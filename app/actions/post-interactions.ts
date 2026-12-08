"use server"

import { db } from "@/lib/db"
import { pusherServer } from "@/lib/pusher"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { getOrIssueInteractionActor } from "@/lib/interaction-session"
import { revalidatePath } from "next/cache"
import { findPubliclyVisiblePost, hasErrorCode } from "./post-visibility"
import { rateLimit } from "@/lib/rate-limit"
import { isValidObjectId } from "@/lib/utils"

const MAX_COMMENT_LENGTH = 2000

async function checkPublicInteractionRateLimit(action: string, limit: number) {
    const session = await getServerSession(authOptions)
    return rateLimit({
        action,
        identifier: session?.user?.id,
        limit,
        windowMs: 60_000,
    })
}

export type PublicCommentPayload = {
    id: string
    content: string
    createdAt: Date
    parentId: string | null
    user: { name: string | null; image: string | null } | null
    likesCount: number
    isLiked: boolean
    replies: PublicCommentPayload[]
}

async function triggerPostEvent(postId: string, event: string, payload: unknown) {
    if (!pusherServer) return
    try {
        await pusherServer.trigger(`post-${postId}`, event, payload)
    } catch (error) {
        console.error(`Error triggering Pusher event ${event}:`, error)
    }
}

export async function likePost(postId: string) {
    try {
        const rateLimitResult = await checkPublicInteractionRateLimit("toggle-like", 30)
        if (!rateLimitResult.ok) {
            return { success: false, error: rateLimitResult.error }
        }

        const post = await findPubliclyVisiblePost(postId)
        if (!post || post.status !== "PUBLISHED") {
            return { success: false, error: "Post not found or unavailable" }
        }

        const actor = await getOrIssueInteractionActor()
        if (!actor.ok) {
            return { success: false, error: actor.error }
        }

        const existingLike = await db.like.findFirst({
            where: { postId: post.id, sessionId: actor.sessionId },
        })

        let action: "like" | "unlike"
        if (existingLike) {
            await db.like.delete({ where: { id: existingLike.id } })
            action = "unlike"
        } else {
            try {
                await db.like.create({
                    data: { postId: post.id, sessionId: actor.sessionId, userId: actor.userId },
                })
            } catch (createError: unknown) {
                if (!hasErrorCode(createError, "P2002")) {
                    throw createError
                }
            }
            action = "like"
        }

        const likesCount = await db.like.count({ where: { postId: post.id } })
        await triggerPostEvent(post.id, "like-update", { action, likesCount })
        revalidatePath(`/blog/${post.slug}`)
        return { success: true, action, likesCount }
    } catch (error) {
        if (hasErrorCode(error, "P2023")) {
            return { success: false, error: "Post not found or unavailable" }
        }
        console.error("Error toggling like:", error)
        return { success: false, error: "Failed to toggle like" }
    }
}

export async function addComment(postId: string, content: string, parentId?: string) {
    try {
        const rateLimitResult = await checkPublicInteractionRateLimit("create-comment", 15)
        if (!rateLimitResult.ok) {
            return { success: false, error: rateLimitResult.error }
        }

        const trimmedContent = typeof content === "string" ? content.trim() : ""
        if (trimmedContent.length === 0) {
            return { success: false, error: "Comment cannot be empty" }
        }
        if (trimmedContent.length > MAX_COMMENT_LENGTH) {
            return { success: false, error: `Comment must be ${MAX_COMMENT_LENGTH} characters or less` }
        }

        const post = await findPubliclyVisiblePost(postId)
        if (!post || post.status !== "PUBLISHED") {
            return { success: false, error: "Post not found or unavailable" }
        }

        let verifiedParentId: string | undefined
        if (parentId !== undefined && parentId !== null) {
            const trimmedParentId = typeof parentId === "string" ? parentId.trim() : ""
            if (!isValidObjectId(trimmedParentId)) {
                return { success: false, error: "Comment not found" }
            }
            const parentComment = await db.comment.findUnique({
                where: { id: trimmedParentId },
                select: { id: true, postId: true },
            })
            if (!parentComment || parentComment.postId !== post.id) {
                return { success: false, error: "Comment not found" }
            }
            verifiedParentId = parentComment.id
        }

        const actor = await getOrIssueInteractionActor()
        if (!actor.ok) {
            return { success: false, error: actor.error }
        }

        const comment = await db.comment.create({
            data: {
                content: trimmedContent,
                postId: post.id,
                sessionId: actor.sessionId,
                userId: actor.userId,
                ...(verifiedParentId ? { parentId: verifiedParentId } : {}),
            },
            select: {
                id: true,
                content: true,
                createdAt: true,
                parentId: true,
                user: { select: { name: true, image: true } },
            },
        })

        // Never serialize sessionId or userId into returned or broadcast payloads.
        const publicComment: PublicCommentPayload = {
            id: comment.id,
            content: comment.content,
            createdAt: comment.createdAt,
            parentId: comment.parentId ?? null,
            user: comment.user ?? null,
            likesCount: 0,
            isLiked: false,
            replies: [],
        }

        await triggerPostEvent(post.id, "new-comment", publicComment)
        revalidatePath(`/blog/${post.slug}`)
        return { success: true, comment: publicComment }
    } catch (error) {
        if (hasErrorCode(error, "P2023")) {
            return { success: false, error: "Post not found or unavailable" }
        }
        console.error("Error adding comment:", error)
        return { success: false, error: "Failed to add comment" }
    }
}

export async function likeComment(commentId: string, postId: string) {
    try {
        const rateLimitResult = await checkPublicInteractionRateLimit("toggle-comment-like", 30)
        if (!rateLimitResult.ok) {
            return { success: false, error: rateLimitResult.error }
        }

        const trimmedCommentId = typeof commentId === "string" ? commentId.trim() : ""
        if (!trimmedCommentId) {
            return { success: false, error: "Comment not found" }
        }

        const post = await findPubliclyVisiblePost(postId)
        if (!post || post.status !== "PUBLISHED") {
            return { success: false, error: "Post not found or unavailable" }
        }

        if (!isValidObjectId(trimmedCommentId)) {
            return { success: false, error: "Comment not found" }
        }

        const targetComment = await db.comment.findUnique({
            where: { id: trimmedCommentId },
            select: { id: true, postId: true },
        })
        if (!targetComment || targetComment.postId !== post.id) {
            return { success: false, error: "Comment not found" }
        }

        const actor = await getOrIssueInteractionActor()
        if (!actor.ok) {
            return { success: false, error: actor.error }
        }

        const existingLike = await db.commentLike.findFirst({
            where: { commentId: targetComment.id, sessionId: actor.sessionId },
        })

        let action: "like" | "unlike"
        if (existingLike) {
            await db.commentLike.delete({ where: { id: existingLike.id } })
            action = "unlike"
        } else {
            try {
                await db.commentLike.create({
                    data: {
                        commentId: targetComment.id,
                        sessionId: actor.sessionId,
                        userId: actor.userId,
                    },
                })
            } catch (createError: unknown) {
                if (!hasErrorCode(createError, "P2002")) {
                    throw createError
                }
            }
            action = "like"
        }

        const likesCount = await db.commentLike.count({
            where: { commentId: targetComment.id },
        })

        await triggerPostEvent(post.id, "comment-like-update", {
            action,
            commentId: targetComment.id,
            likesCount,
        })
        revalidatePath(`/blog/${post.slug}`)
        return { success: true, action, likesCount }
    } catch (error) {
        if (hasErrorCode(error, "P2023")) {
            return { success: false, error: "Post not found or unavailable" }
        }
        console.error("Error toggling comment like:", error)
        return { success: false, error: "Failed to toggle comment like" }
    }
}

export async function toggleBookmark(postId: string): Promise<
    | { success: true; action: "saved" | "removed" }
    | { success: false; error: string }
> {
    try {
        const session = await getServerSession(authOptions)
        if (!session?.user?.id) {
            return { success: false, error: "Unauthorized" }
        }

        const rateLimitResult = await rateLimit({
            action: "toggle-bookmark",
            identifier: session.user.id,
            limit: 30,
            windowMs: 60_000,
        })
        if (!rateLimitResult.ok) {
            return { success: false, error: rateLimitResult.error }
        }

        const trimmedPostId = typeof postId === "string" ? postId.trim() : ""
        if (!isValidObjectId(trimmedPostId)) {
            return { success: false, error: "Post not found or unavailable" }
        }

        const post = await findPubliclyVisiblePost(trimmedPostId)

        if (!post) {
            return { success: false, error: "Post not found or unavailable" }
        }

        const revalidateBookmarkPaths = () => {
            revalidatePath(`/blog/${post.slug}`)
            if (session.user.username) {
                revalidatePath(`/${session.user.username}`)
            }
        }

        const deleted = await db.bookmark.deleteMany({
            where: { userId: session.user.id, postId: trimmedPostId },
        })

        if (deleted.count > 0) {
            revalidateBookmarkPaths()
            return { success: true, action: "removed" }
        }

        try {
            await db.bookmark.create({
                data: { userId: session.user.id, postId: trimmedPostId },
            })
        } catch (createError: unknown) {
            // Ignore duplicate-key race from rapid double-clicks on @@unique([userId, postId]).
            if (!hasErrorCode(createError, "P2002")) {
                throw createError
            }
        }

        revalidateBookmarkPaths()
        return { success: true, action: "saved" }
    } catch (error: unknown) {
        if (hasErrorCode(error, "P2023")) {
            return { success: false, error: "Post not found or unavailable" }
        }
        console.error("Error toggling bookmark:", error)
        return { success: false, error: "Failed to toggle bookmark" }
    }
}
