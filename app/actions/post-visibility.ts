import { PostStatus } from "@prisma/client"
import { db } from "@/lib/db"
import { isValidObjectId } from "@/lib/utils"

export function hasErrorCode(error: unknown, expected: string): boolean {
    return (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === expected
    )
}

/**
 * Checks whether a post may be surfaced to readers/interactions without weakening draft privacy.
 */
export function isPostPubliclyVisible(
    post: { status: PostStatus | string; scheduledPublishAt?: Date | null } | null,
    now = new Date()
): boolean {
    return Boolean(
        post &&
            post.status === PostStatus.PUBLISHED &&
            (!post.scheduledPublishAt || post.scheduledPublishAt <= now)
    )
}

export async function findPubliclyVisiblePost(postId: string, now = new Date()) {
    const trimmedPostId = typeof postId === "string" ? postId.trim() : ""
    if (!isValidObjectId(trimmedPostId)) {
        return null
    }

    const post = await db.post.findUnique({
        where: { id: trimmedPostId },
        select: { id: true, slug: true, status: true, scheduledPublishAt: true },
    })

    if (!isPostPubliclyVisible(post, now)) {
        return null
    }

    return post
}
