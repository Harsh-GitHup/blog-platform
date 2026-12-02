// lib/actions/post.actions.ts
"use server"

import { PostStatus, Prisma } from "@prisma/client"
import { db } from "@/lib/db"
import { parseFuturePublishTimestamp } from "@/lib/utils"
import { revalidatePath } from "next/cache"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"

export type CreatePostInput = {
    title: string
    slug: string
    content: string
    image?: string
    excerpt?: string
    authorId: string
    categoryId?: string
    tagIds: string[]
    status?: PostStatus
    scheduledPublishAt?: Date | string | null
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
        if (!session?.user?.id || session.user.id !== data.authorId) {
            return { success: false, error: "Unauthorized" }
        }

        const requestedStatus = data.status ?? PostStatus.DRAFT
        const resolved = resolvePublishFields(requestedStatus, data.scheduledPublishAt)
        if (!resolved.ok) {
            return { success: false, error: resolved.error }
        }

        const post = await db.post.create({
            data: {
                title: data.title,
                slug: data.slug,
                content: data.content,
                image: data.image,
                excerpt: data.excerpt,
                authorId: data.authorId,
                categoryId: data.categoryId,
                tagIds: data.tagIds,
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
        console.error("Failed to create post:", error)
        return { success: false, error: "Database error occurred" }
    }
}

export async function updatePost(id: string, data: Partial<CreatePostInput>) {
    try {
        const session = await getServerSession(authOptions)
        if (!session?.user?.id) {
            return { success: false, error: "Unauthorized" }
        }

        const existingPost = await db.post.findUnique({ where: { id } })
        if (!existingPost || existingPost.authorId !== session.user.id) {
            return { success: false, error: "Unauthorized or post not found" }
        }

        const updateData: Prisma.PostUncheckedUpdateInput = {
            ...(data.title !== undefined ? { title: data.title } : {}),
            ...(data.slug !== undefined ? { slug: data.slug } : {}),
            ...(data.content !== undefined ? { content: data.content } : {}),
            ...(data.image !== undefined ? { image: data.image } : {}),
            ...(data.excerpt !== undefined ? { excerpt: data.excerpt } : {}),
            ...(data.categoryId !== undefined ? { categoryId: data.categoryId } : {}),
            ...(data.tagIds !== undefined ? { tagIds: data.tagIds } : {}),
        }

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
            where: { id },
            data: updateData,
        })
        revalidatePath("/")
        revalidatePath("/blog")
        revalidatePath(`/blog/${post.slug}`)
        revalidatePath(`/${session.user.username || "admin"}`)
        revalidatePath(`/${session.user.username || "admin"}/posts`)
        return { success: true, post }
    } catch (error) {
        console.error("Failed to update post:", error)
        return { success: false, error: "Database error occurred" }
    }
}

export async function getPublishedPosts(query?: string, categoryName?: string) {
    try {
        const whereClause: Prisma.PostWhereInput = { status: PostStatus.PUBLISHED }
        
        if (query) {
            whereClause.OR = [
                { title: { contains: query, mode: "insensitive" } },
                { excerpt: { contains: query, mode: "insensitive" } },
                { content: { contains: query, mode: "insensitive" } },
            ]
        }
        
        if (categoryName && categoryName !== 'all') {
            whereClause.category = { name: categoryName }
        }

        const posts = await db.post.findMany({
            where: whereClause,
            orderBy: { publishedAt: "desc" },
            include: {
                author: { select: { name: true, image: true, username: true } },
                category: true,
                tags: true,
            },
            take: 20, // increased take slightly for better search results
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

        const existingPost = await db.post.findUnique({ where: { id } })
        if (!existingPost || existingPost.authorId !== session.user.id) {
            return { success: false, error: "Unauthorized or post not found" }
        }

        const comments = await db.comment.findMany({ where: { postId: id }, select: { id: true } })
        const commentIds = comments.map(c => c.id)

        if (commentIds.length > 0) {
            await db.commentLike.deleteMany({ where: { commentId: { in: commentIds } } })
        }
        await db.comment.deleteMany({ where: { postId: id } })
        await db.like.deleteMany({ where: { postId: id } })
        await db.bookmark.deleteMany({ where: { postId: id } })
        
        await db.post.delete({ where: { id } })
        revalidatePath(`/${session.user.username || 'admin'}`)
        return { success: true }
    } catch (error: any) {
        console.error("DELETE_POST_ERROR:", error)
        return { success: false, error: error?.message || "Delete failed" }
    }
}

export async function incrementViewCount(slug: string) {
    try {
        await db.post.update({
            where: { slug },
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
        console.error("Failed to fetch categories:", error)
        return []
    }
}