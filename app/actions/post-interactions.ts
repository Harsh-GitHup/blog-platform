"use server"

import { db } from "@/lib/db"
import { pusherServer } from "@/lib/pusher"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"

import { revalidatePath } from "next/cache"
import { findPubliclyVisiblePost, hasErrorCode } from "./post-visibility"

export async function likePost(postId: string, sessionId: string) {
    try {
        const post = await findPubliclyVisiblePost(postId)
        if (!post) {
            return { success: false, error: "Post not found or unavailable" }
        }

        const session = await getServerSession(authOptions)
        const userId = session?.user?.id

        const existingLike = await db.like.findFirst({
            where: { postId, sessionId },
        })

        if (existingLike) {
            await db.like.delete({ where: { id: existingLike.id } })
            await pusherServer.trigger(`post-${postId}`, "like-update", { action: "unlike", sessionId })
            revalidatePath('/blog/[slug]', 'page')
            return { success: true, action: "unlike" }
        }

        await db.like.create({
            data: { postId, sessionId, userId: userId || null },
        })
        await pusherServer.trigger(`post-${postId}`, "like-update", { action: "like", sessionId })
        revalidatePath('/blog/[slug]', 'page')
        return { success: true, action: "like" }
    } catch (error) {
        if (hasErrorCode(error, "P2023")) {
            return { success: false, error: "Post not found or unavailable" }
        }
        console.error("Error toggling like:", error)
        return { success: false, error: "Failed to toggle like" }
    }
}

export async function addComment(postId: string, content: string, sessionId: string, parentId?: string) {
    try {
        if (!content || content.trim().length === 0) {
            return { success: false, error: "Comment cannot be empty" }
        }

        const post = await findPubliclyVisiblePost(postId)
        if (!post) {
            return { success: false, error: "Post not found or unavailable" }
        }

        const session = await getServerSession(authOptions)
        const userId = session?.user?.id

        const comment = await db.comment.create({
            data: {
                content,
                postId,
                sessionId,
                userId: userId || null,
                ...(parentId && { parentId }),
            },
            include: {
                user: { select: { name: true, image: true } },
                likes: true,
                replies: { include: { user: { select: { name: true, image: true } }, likes: true } }
            },
        })

        await pusherServer.trigger(`post-${postId}`, "new-comment", comment)
        revalidatePath('/blog/[slug]', 'page')
        return { success: true, comment }
    } catch (error) {
        if (hasErrorCode(error, "P2023")) {
            return { success: false, error: "Post not found or unavailable" }
        }
        console.error("Error adding comment:", error)
        return { success: false, error: "Failed to add comment" }
    }
}

export async function likeComment(commentId: string, postId: string, sessionId: string) {
    try {
        const post = await findPubliclyVisiblePost(postId)
        if (!post) {
            return { success: false, error: "Post not found or unavailable" }
        }

        const session = await getServerSession(authOptions)
        const userId = session?.user?.id

        const existingLike = await db.commentLike.findFirst({
            where: { commentId, sessionId },
        })

        if (existingLike) {
            await db.commentLike.delete({ where: { id: existingLike.id } })
            await pusherServer.trigger(`post-${postId}`, "comment-like-update", { action: "unlike", commentId, sessionId })
            revalidatePath('/blog/[slug]', 'page')
            return { success: true, action: "unlike" }
        }

        await db.commentLike.create({
            data: { commentId, sessionId, userId: userId || null },
        })
        await pusherServer.trigger(`post-${postId}`, "comment-like-update", { action: "like", commentId, sessionId })
        revalidatePath('/blog/[slug]', 'page')
        return { success: true, action: "like" }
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

        const trimmedPostId = typeof postId === "string" ? postId.trim() : ""
        if (!trimmedPostId) {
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
