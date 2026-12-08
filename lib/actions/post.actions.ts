// lib/actions/post.actions.ts
"use server"

import { PostStatus, Prisma } from "@prisma/client"
import { z } from "zod"
import { db } from "@/lib/db"
import { sanitizePostContent } from "@/lib/sanitize"
import {
    calculateReadingTime,
    parseFuturePublishTimestamp,
    isValidObjectId,
    extractUploadThingKey,
    extractUploadThingKeysFromHtml,
} from "@/lib/utils"
import { hasErrorCode } from "@/app/actions/post-visibility"
import { rateLimit } from "@/lib/rate-limit"
import { deleteUploadThingFiles } from "@/lib/uploadthing-server"
import { revalidatePath } from "next/cache"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"

export type CreatePostInput = {
    title: string
    slug: string
    content: string
    image?: string
    excerpt?: string
    authorId?: string
    categoryId?: string
    tagIds: string[]
    status?: PostStatus
    scheduledPublishAt?: Date | string | null
}

export type UpdatePostInput = {
    title?: string
    slug?: string
    content?: string
    image?: string
    excerpt?: string
    categoryId?: string
    tagIds?: string[]
    status?: PostStatus
    scheduledPublishAt?: Date | string | null
}

const postFieldsSchema = z.object({
    title: z.string().trim().min(3, "Title must be at least 3 characters").max(200, "Title must be at most 200 characters"),
    slug: z
        .string()
        .trim()
        .min(1, "Slug is required")
        .max(200, "Slug must be at most 200 characters")
        .regex(/^[a-z0-9-]+$/i, "Slug may only contain letters, numbers, and hyphens"),
    content: z.string().min(1, "Content is required"),
    image: z
        .string()
        .trim()
        .refine(
            (val) => val === "" || (val.startsWith("/") && !val.startsWith("//")) || /^https?:\/\//i.test(val),
            "Invalid image URL"
        )
        .optional()
        .nullable(),
    excerpt: z.string().trim().max(500, "Excerpt must be at most 500 characters").optional().nullable(),
})

function computePostReadingTime(html: string): number {
    const plainText = html.replace(/<[^>]+>/g, " ").trim()
    return plainText ? calculateReadingTime(plainText) : 1
}

function resolvePublishFields(
    nextStatus: PostStatus,
    scheduledPublishAt: Date | string | null | undefined,
    existingPublishedAt: Date | null = null
):
    | {
          ok: true
          data: {
              status: PostStatus
              publishedAt: Date | null
              scheduledPublishAt: Date | null
          }
      }
    | { ok: false; error: string } {
    if (nextStatus === PostStatus.SCHEDULED) {
        if (!scheduledPublishAt) {
            return { ok: false, error: "Scheduled publish time is required" }
        }
        const parsed = parseFuturePublishTimestamp(scheduledPublishAt)
        if (!parsed.valid) {
            return { ok: false, error: parsed.error }
        }
        return {
            ok: true,
            data: {
                status: PostStatus.SCHEDULED,
                publishedAt: null,
                scheduledPublishAt: parsed.date,
            },
        }
    }

    if (nextStatus === PostStatus.PUBLISHED) {
        return {
            ok: true,
            data: {
                status: PostStatus.PUBLISHED,
                publishedAt: existingPublishedAt ?? new Date(),
                scheduledPublishAt: null,
            },
        }
    }

    return {
        ok: true,
        data: {
            status: PostStatus.DRAFT,
            publishedAt: null,
            scheduledPublishAt: null,
        },
    }
}

export async function createPost(data: CreatePostInput) {
    try {
        const session = await getServerSession(authOptions)
        if (!session?.user?.id) {
            return { success: false, error: "Unauthorized" }
        }

        const rateLimitResult = await rateLimit({
            action: "create-post",
            identifier: session.user.id,
            limit: 10,
            windowMs: 60_000,
        })
        if (!rateLimitResult.ok) {
            return { success: false, error: rateLimitResult.error }
        }

        const normalizedCategoryId =
            typeof data.categoryId === "string" && data.categoryId.trim() !== ""
                ? data.categoryId.trim()
                : undefined
        if (normalizedCategoryId && !isValidObjectId(normalizedCategoryId)) {
            return { success: false, error: "Invalid category ID" }
        }

        const tagIds = Array.isArray(data.tagIds) ? data.tagIds : []
        if (tagIds.some((tagId) => !isValidObjectId(tagId))) {
            return { success: false, error: "Invalid tag ID" }
        }

        const parsedFields = postFieldsSchema.safeParse({
            title: data.title,
            slug: data.slug,
            content: data.content,
            image: data.image,
            excerpt: data.excerpt,
        })
        if (!parsedFields.success) {
            return { success: false, error: parsedFields.error.issues[0]?.message || "Invalid post fields" }
        }

        const requestedStatus = data.status ?? PostStatus.DRAFT
        const resolved = resolvePublishFields(requestedStatus, data.scheduledPublishAt)
        if (!resolved.ok) {
            return { success: false, error: resolved.error }
        }

        const sanitizedContent = sanitizePostContent(parsedFields.data.content)
        const normalizedImage = parsedFields.data.image ? parsedFields.data.image : null
        const normalizedExcerpt = parsedFields.data.excerpt ? parsedFields.data.excerpt : null

        const post = await db.post.create({
            data: {
                title: parsedFields.data.title,
                slug: parsedFields.data.slug,
                content: sanitizedContent,
                readingTime: computePostReadingTime(sanitizedContent),
                image: normalizedImage,
                excerpt: normalizedExcerpt,
                authorId: session.user.id,
                categoryId: normalizedCategoryId,
                tagIds,
                status: resolved.data.status,
                publishedAt: resolved.data.publishedAt,
                scheduledPublishAt: resolved.data.scheduledPublishAt,
            },
        })

        revalidatePath("/")
        revalidatePath("/blog")
        revalidatePath(`/${session.user.username || "admin"}`)
        revalidatePath(`/${session.user.username || "admin"}/posts`)

        return { success: true, post }
    } catch (error) {
        if (hasErrorCode(error, "P2002")) {
            return { success: false, error: "A post with this URL slug already exists" }
        }
        console.error("Failed to create post:", error)
        return { success: false, error: "Database error occurred" }
    }
}

export async function updatePost(id: string, data: UpdatePostInput) {
    try {
        const session = await getServerSession(authOptions)
        if (!session?.user?.id) {
            return { success: false, error: "Unauthorized" }
        }

        const rateLimitResult = await rateLimit({
            action: "update-post",
            identifier: session.user.id,
            limit: 10,
            windowMs: 60_000,
        })
        if (!rateLimitResult.ok) {
            return { success: false, error: rateLimitResult.error }
        }

        const trimmedId = typeof id === "string" ? id.trim() : ""
        if (!isValidObjectId(trimmedId)) {
            return { success: false, error: "Invalid ID" }
        }

        const normalizedCategoryId =
            data.categoryId === undefined
                ? undefined
                : data.categoryId.trim() === ""
                  ? null
                  : data.categoryId.trim()
        if (normalizedCategoryId && !isValidObjectId(normalizedCategoryId)) {
            return { success: false, error: "Invalid category ID" }
        }
        if (data.tagIds !== undefined && (!Array.isArray(data.tagIds) || data.tagIds.some((t) => !isValidObjectId(t)))) {
            return { success: false, error: "Invalid tag ID" }
        }

        const parsedPartial = postFieldsSchema.partial().safeParse({
            ...(data.title !== undefined && { title: data.title }),
            ...(data.slug !== undefined && { slug: data.slug }),
            ...(data.content !== undefined && { content: data.content }),
            ...(data.image !== undefined && { image: data.image }),
            ...(data.excerpt !== undefined && { excerpt: data.excerpt }),
        })
        if (!parsedPartial.success) {
            return { success: false, error: parsedPartial.error.issues[0]?.message || "Invalid post fields" }
        }

        const existingPost = await db.post.findUnique({ where: { id: trimmedId } })
        if (!existingPost || existingPost.authorId !== session.user.id) {
            return { success: false, error: "Unauthorized or post not found" }
        }

        // Strict allowlist of client-editable fields to prevent mass assignment (authorId, views, publishedAt).
        const updateData: Prisma.PostUncheckedUpdateInput = {}
        if (parsedPartial.data.title !== undefined) updateData.title = parsedPartial.data.title
        if (parsedPartial.data.slug !== undefined) updateData.slug = parsedPartial.data.slug
        if (parsedPartial.data.content !== undefined) {
            const sanitizedContent = sanitizePostContent(parsedPartial.data.content)
            updateData.content = sanitizedContent
            updateData.readingTime = computePostReadingTime(sanitizedContent)
        }
        if (parsedPartial.data.image !== undefined) {
            updateData.image = parsedPartial.data.image ? parsedPartial.data.image : null
        }
        if (parsedPartial.data.excerpt !== undefined) {
            updateData.excerpt = parsedPartial.data.excerpt ? parsedPartial.data.excerpt : null
        }
        if (normalizedCategoryId !== undefined) updateData.categoryId = normalizedCategoryId
        if (data.tagIds !== undefined) updateData.tagIds = data.tagIds

        if (data.status !== undefined) {
            const resolved = resolvePublishFields(
                data.status,
                data.scheduledPublishAt,
                existingPost.publishedAt
            )
            if (!resolved.ok) {
                return { success: false, error: resolved.error }
            }
            updateData.status = resolved.data.status
            updateData.publishedAt = resolved.data.publishedAt
            updateData.scheduledPublishAt = resolved.data.scheduledPublishAt
        } else if (data.scheduledPublishAt !== undefined && existingPost.status === PostStatus.SCHEDULED) {
            const resolved = resolvePublishFields(
                PostStatus.SCHEDULED,
                data.scheduledPublishAt,
                existingPost.publishedAt
            )
            if (!resolved.ok) {
                return { success: false, error: resolved.error }
            }
            updateData.scheduledPublishAt = resolved.data.scheduledPublishAt
        }

        const post = await db.post.update({
            where: { id: trimmedId },
            data: updateData,
        })

        // Remove any UploadThing cover or inline editor files that are no longer referenced by this post.
        const nextImage = data.image !== undefined ? data.image : existingPost.image
        const nextContent =
            typeof updateData.content === "string" ? updateData.content : existingPost.content
        const previousKeys = new Set([
            ...(extractUploadThingKey(existingPost.image)
                ? [extractUploadThingKey(existingPost.image)!]
                : []),
            ...extractUploadThingKeysFromHtml(existingPost.content),
        ])
        const nextKeys = new Set([
            ...(extractUploadThingKey(nextImage) ? [extractUploadThingKey(nextImage)!] : []),
            ...extractUploadThingKeysFromHtml(nextContent),
        ])
        const removedKeys = Array.from(previousKeys).filter((key) => !nextKeys.has(key))
        await deleteUploadThingFiles(removedKeys)

        revalidatePath("/")
        revalidatePath("/blog")
        revalidatePath(`/blog/${post.slug}`)
        revalidatePath(`/${session.user.username || "admin"}`)
        revalidatePath(`/${session.user.username || "admin"}/posts`)
        return { success: true, post }
    } catch (error) {
        if (hasErrorCode(error, "P2002")) {
            return { success: false, error: "A post with this URL slug already exists" }
        }
        console.error("Failed to update post:", error)
        return { success: false, error: "Database error occurred" }
    }
}

export async function getPublishedPosts(query?: string, categoryName?: string) {
    try {
        const now = new Date()
        const whereClause: Prisma.PostWhereInput = {
            status: PostStatus.PUBLISHED,
            AND: [
                {
                    OR: [
                        { scheduledPublishAt: null },
                        { scheduledPublishAt: { isSet: false } },
                        { scheduledPublishAt: { lte: now } },
                    ],
                },
            ],
        }

        if (query) {
            whereClause.OR = [
                { title: { contains: query, mode: "insensitive" } },
                { excerpt: { contains: query, mode: "insensitive" } },
                { content: { contains: query, mode: "insensitive" } },
            ]
        }

        if (categoryName && categoryName !== "all") {
            whereClause.category = { name: categoryName }
        }

        const posts = await db.post.findMany({
            where: whereClause,
            orderBy: { publishedAt: "desc" },
            select: {
                id: true,
                title: true,
                slug: true,
                excerpt: true,
                image: true,
                status: true,
                publishedAt: true,
                scheduledPublishAt: true,
                readingTime: true,
                views: true,
                createdAt: true,
                updatedAt: true,
                authorId: true,
                categoryId: true,
                tagIds: true,
                author: { select: { name: true, image: true, username: true } },
                category: true,
                tags: true,
            },
            take: 20,
        })

        return posts.map(post => ({
            ...post,
            createdAt: post.createdAt.toISOString(),
            updatedAt: post.updatedAt.toISOString(),
            publishedAt: post.publishedAt?.toISOString() || null,
        }))
    } catch (error) {
        console.error("FETCH_POSTS_ERROR: Database unavailable.")
        return []
    }
}

export async function deletePost(id: string) {
    try {
        const session = await getServerSession(authOptions)
        if (!session?.user?.id) {
            return { success: false, error: "Unauthorized" }
        }

        const rateLimitResult = await rateLimit({
            action: "delete-post",
            identifier: session.user.id,
            limit: 10,
            windowMs: 60_000,
        })
        if (!rateLimitResult.ok) {
            return { success: false, error: rateLimitResult.error }
        }

        const trimmedId = typeof id === "string" ? id.trim() : ""
        if (!isValidObjectId(trimmedId)) {
            return { success: false, error: "Invalid ID" }
        }

        const existingPost = await db.post.findUnique({ where: { id: trimmedId } })
        if (!existingPost || existingPost.authorId !== session.user.id) {
            return { success: false, error: "Unauthorized or post not found" }
        }

        const comments = await db.comment.findMany({ where: { postId: trimmedId }, select: { id: true } })
        const commentIds = comments.map(c => c.id)

        if (commentIds.length > 0) {
            await db.commentLike.deleteMany({ where: { commentId: { in: commentIds } } })
        }
        await db.comment.deleteMany({ where: { postId: trimmedId } })
        await db.like.deleteMany({ where: { postId: trimmedId } })
        await db.bookmark.deleteMany({ where: { postId: trimmedId } })
        
        await db.post.delete({ where: { id: trimmedId } })

        const keysToDelete = [
            ...(extractUploadThingKey(existingPost.image)
                ? [extractUploadThingKey(existingPost.image)!]
                : []),
            ...extractUploadThingKeysFromHtml(existingPost.content),
        ]
        await deleteUploadThingFiles(keysToDelete)

        revalidatePath("/")
        revalidatePath("/blog")
        revalidatePath(`/${session.user.username || 'admin'}`)
        revalidatePath(`/${session.user.username || 'admin'}/posts`)
        return { success: true }
    } catch (error) {
        console.error("DELETE_POST_ERROR:", error)
        return { success: false, error: "Failed to delete post" }
    }
}

export async function incrementViewCount(slug: string) {
    try {
        const trimmedSlug = typeof slug === "string" ? slug.trim() : ""
        const rateLimitResult = await rateLimit({
            action: "increment-view",
            limit: 60,
            windowMs: 60_000,
        })
        if (!rateLimitResult.ok) {
            return { success: false, error: rateLimitResult.error }
        }

        if (!trimmedSlug) {
            return { success: false }
        }

        const now = new Date()
        await db.post.updateMany({
            where: {
                slug: trimmedSlug,
                status: PostStatus.PUBLISHED,
                OR: [
                    { scheduledPublishAt: null },
                    { scheduledPublishAt: { isSet: false } },
                    { scheduledPublishAt: { lte: now } },
                ],
            },
            data: { views: { increment: 1 } }
        })
        return { success: true }
    } catch (error) {
        console.error("Failed to increment views:", error)
        return { success: false }
    }
}

export async function getCategories() {
    try {
        return await db.category.findMany({
            orderBy: { name: 'asc' }
        })
    } catch (error) {
        console.error(
            "FETCH_CATEGORIES_ERROR: Database unavailable.",
            error instanceof Error ? error.message : ""
        )
        return []
    }
}