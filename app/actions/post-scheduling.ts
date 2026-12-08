"use server"

import { timingSafeEqual } from "crypto"
import { PostStatus, Prisma } from "@prisma/client"
import { getServerSession } from "next-auth"
import { revalidatePath } from "next/cache"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { parseFuturePublishTimestamp, isValidObjectId } from "@/lib/utils"
import { hasErrorCode } from "./post-visibility"
import { rateLimit } from "@/lib/rate-limit"

interface ScheduledPostSummary {
    id: string
    slug: string
    status: PostStatus
    publishedAt: Date | null
    scheduledPublishAt: Date | null
}

type ScheduleActionResult =
    | { success: true; post: ScheduledPostSummary }
    | { success: false; error: string }

type PublishDueResult =
    | { success: true; publishedCount: number; slugs: string[] }
    | { success: false; error: string }

const POST_SUMMARY_SELECT = {
    id: true,
    slug: true,
    status: true,
    publishedAt: true,
    scheduledPublishAt: true,
} as const

function secretsMatch(provided: string, expected: string): boolean {
    const providedBuf = Buffer.from(provided, "utf8")
    const expectedBuf = Buffer.from(expected, "utf8")
    if (providedBuf.length !== expectedBuf.length) {
        return false
    }
    return timingSafeEqual(providedBuf, expectedBuf)
}

function revalidatePostPaths(slugs: string[], usernames: Array<string | null | undefined>) {
    revalidatePath("/")
    revalidatePath("/blog")

    for (const slug of new Set(slugs)) {
        revalidatePath(`/blog/${slug}`)
    }

    for (const username of new Set(usernames)) {
        if (username) {
            revalidatePath(`/${username}`)
            revalidatePath(`/${username}/posts`)
        }
    }
}

async function findOwnedPost(postId: string, userId: string) {
    const post = await db.post.findUnique({
        where: { id: postId },
        select: { id: true, slug: true, status: true, authorId: true },
    })

    if (!post) {
        return { ok: false as const, error: "Post not found" }
    }

    if (post.authorId !== userId) {
        return { ok: false as const, error: "Forbidden" }
    }

    return { ok: true as const, post }
}

function normalizePostId(postId: string): string {
    return typeof postId === "string" ? postId.trim() : ""
}

/**
 * Schedules an owned post for future publication while keeping status non-PUBLISHED
 * so existing draft visibility gates continue hiding it from readers until due.
 */
export async function schedulePost(
    postId: string,
    scheduledPublishAt: Date | string
): Promise<ScheduleActionResult> {
    try {
        const session = await getServerSession(authOptions)
        if (!session?.user?.id) {
            return { success: false, error: "Unauthorized" }
        }

        const rateLimitResult = await rateLimit({
            action: "schedule-post",
            identifier: session.user.id,
            limit: 20,
            windowMs: 60_000,
        })
        if (!rateLimitResult.ok) {
            return { success: false, error: rateLimitResult.error }
        }

        const trimmedPostId = normalizePostId(postId)
        if (!trimmedPostId) {
            return { success: false, error: "Post ID is required" }
        }
        if (!isValidObjectId(trimmedPostId)) {
            return { success: false, error: "Post not found" }
        }

        const parsedDate = parseFuturePublishTimestamp(scheduledPublishAt)
        if (!parsedDate.valid) {
            return { success: false, error: parsedDate.error }
        }
        const targetDate = parsedDate.date

        const ownership = await findOwnedPost(trimmedPostId, session.user.id)
        if (!ownership.ok) {
            return { success: false, error: ownership.error }
        }

        const updatedPost = await db.post.update({
            where: { id: ownership.post.id },
            data: {
                status: PostStatus.SCHEDULED,
                scheduledPublishAt: targetDate,
                publishedAt: null,
            },
            select: POST_SUMMARY_SELECT,
        })

        revalidatePostPaths([updatedPost.slug], [session.user.username])
        return { success: true, post: updatedPost }
    } catch (error: unknown) {
        if (hasErrorCode(error, "P2023")) {
            return { success: false, error: "Post not found" }
        }
        console.error("Error scheduling post:", error)
        return { success: false, error: "Failed to schedule post" }
    }
}

/**
 * Reverts a SCHEDULED post back to DRAFT and clears its scheduled publish timestamp.
 */
export async function unschedulePost(postId: string): Promise<ScheduleActionResult> {
    try {
        const session = await getServerSession(authOptions)
        if (!session?.user?.id) {
            return { success: false, error: "Unauthorized" }
        }

        const rateLimitResult = await rateLimit({
            action: "unschedule-post",
            identifier: session.user.id,
            limit: 20,
            windowMs: 60_000,
        })
        if (!rateLimitResult.ok) {
            return { success: false, error: rateLimitResult.error }
        }

        const trimmedPostId = normalizePostId(postId)
        if (!trimmedPostId) {
            return { success: false, error: "Post ID is required" }
        }
        if (!isValidObjectId(trimmedPostId)) {
            return { success: false, error: "Post not found" }
        }

        const ownership = await findOwnedPost(trimmedPostId, session.user.id)
        if (!ownership.ok) {
            return { success: false, error: ownership.error }
        }

        if (ownership.post.status !== PostStatus.SCHEDULED) {
            return { success: false, error: "Post is not scheduled" }
        }

        const updatedPost = await db.post.update({
            where: { id: ownership.post.id },
            data: {
                status: PostStatus.DRAFT,
                scheduledPublishAt: null,
                publishedAt: null,
            },
            select: POST_SUMMARY_SELECT,
        })

        revalidatePostPaths([updatedPost.slug], [session.user.username])
        return { success: true, post: updatedPost }
    } catch (error: unknown) {
        if (hasErrorCode(error, "P2023")) {
            return { success: false, error: "Post not found" }
        }
        console.error("Error unscheduling post:", error)
        return { success: false, error: "Failed to unschedule post" }
    }
}

/**
 * Promotes due SCHEDULED posts whose scheduledPublishAt <= now to PUBLISHED.
 * Strictly requires status === SCHEDULED so DRAFT posts are never promoted.
 */
export async function publishDueScheduledPosts(
    cronSecret?: string
): Promise<PublishDueResult> {
    try {
        let scopedAuthorId: string | undefined

        if (cronSecret !== undefined) {
            const secretLimit = await rateLimit({
                action: "publish-scheduled-cron",
                limit: 30,
                windowMs: 60_000,
            })
            if (!secretLimit.ok) {
                return { success: false, error: secretLimit.error }
            }
            const expectedSecret = process.env.CRON_SECRET
            if (!expectedSecret || !cronSecret || !secretsMatch(cronSecret, expectedSecret)) {
                return { success: false, error: "Unauthorized" }
            }
        } else {
            const session = await getServerSession(authOptions)
            if (!session?.user?.id) {
                return { success: false, error: "Unauthorized" }
            }
            const rateLimitResult = await rateLimit({
                action: "publish-scheduled",
                identifier: session.user.id,
                limit: 10,
                windowMs: 60_000,
            })
            if (!rateLimitResult.ok) {
                return { success: false, error: rateLimitResult.error }
            }
            const dbUser = await db.user.findUnique({
                where: { id: session.user.id },
                select: { role: true },
            })
            if (dbUser?.role !== "ADMIN") {
                scopedAuthorId = session.user.id
            }
        }

        const now = new Date()
        const dueWhere: Prisma.PostWhereInput = {
            status: PostStatus.SCHEDULED,
            scheduledPublishAt: { lte: now },
            ...(scopedAuthorId ? { authorId: scopedAuthorId } : {}),
        }

        const duePosts = await db.post.findMany({
            where: dueWhere,
            select: {
                id: true,
                slug: true,
                author: { select: { username: true } },
            },
        })

        if (duePosts.length === 0) {
            return { success: true, publishedCount: 0, slugs: [] }
        }

        // Re-assert SCHEDULED and scheduledPublishAt <= now to avoid races against reschedules/unschedules.
        const result = await db.post.updateMany({
            where: {
                id: { in: duePosts.map((post) => post.id) },
                status: PostStatus.SCHEDULED,
                scheduledPublishAt: { lte: now },
            },
            data: {
                status: PostStatus.PUBLISHED,
                publishedAt: now,
                scheduledPublishAt: null,
            },
        })

        if (result.count > 0) {
            revalidatePostPaths(
                duePosts.map((post) => post.slug),
                duePosts.map((post) => post.author?.username)
            )
        }

        return {
            success: true,
            publishedCount: result.count,
            slugs: result.count > 0 ? duePosts.map((post) => post.slug) : [],
        }
    } catch (error: unknown) {
        console.error("Error publishing scheduled posts:", error)
        return { success: false, error: "Failed to publish scheduled posts" }
    }
}
