"use client"

import { useState, useEffect, useCallback, useId } from "react"
import { pusherClient } from "@/lib/pusher"
import { addComment, likeComment } from "@/app/actions/post-interactions"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { formatDistanceToNow } from "date-fns"
import { Heart, Reply } from "lucide-react"
import { cn } from "@/lib/utils"
import toast from "react-hot-toast"

export type CommentData = {
    id: string
    content: string
    createdAt: Date | string
    parentId?: string | null
    user: { name: string | null; image: string | null } | null
    likesCount: number
    isLiked?: boolean
    replies?: CommentData[]
}

interface CommentSectionProps {
    postId: string
    initialComments: CommentData[]
}

function insertCommentIntoTree(list: CommentData[], incoming: CommentData): CommentData[] {
    if (!incoming.parentId) {
        if (list.some((c) => c.id === incoming.id)) return list
        return [incoming, ...list]
    }

    const addReplyToTree = (commentsList: CommentData[]): CommentData[] =>
        commentsList.map((c) => {
            if (c.id === incoming.parentId) {
                const replies = c.replies || []
                if (replies.some((r) => r.id === incoming.id)) return c
                return { ...c, replies: [...replies, incoming] }
            }
            if (c.replies && c.replies.length > 0) {
                return { ...c, replies: addReplyToTree(c.replies) }
            }
            return c
        })

    return addReplyToTree(list)
}

function countComments(list: CommentData[]): number {
    return list.reduce((acc, curr) => acc + 1 + (curr.replies ? countComments(curr.replies) : 0), 0)
}

function CommentItem({
    comment,
    postId,
    onReplySubmit,
    depth = 0,
}: {
    comment: CommentData
    postId: string
    onReplySubmit: (parentId: string, content: string) => Promise<boolean>
    depth?: number
}) {
    const [isReplying, setIsReplying] = useState(false)
    const [replyContent, setReplyContent] = useState("")
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [isLiking, setIsLiking] = useState(false)
    const [likesCount, setLikesCount] = useState(comment.likesCount)
    const [isLiked, setIsLiked] = useState(Boolean(comment.isLiked))
    const replyInputId = useId()

    useEffect(() => {
        if (!pusherClient) return

        const channel = pusherClient.subscribe(`post-${postId}`)
        const handleLikeUpdate = (data: {
            action?: "like" | "unlike"
            commentId: string
            likesCount?: number
        }) => {
            if (data.commentId === comment.id && typeof data.likesCount === "number") {
                setLikesCount(data.likesCount)
            }
        }
        channel.bind("comment-like-update", handleLikeUpdate)
        return () => {
            channel.unbind?.("comment-like-update", handleLikeUpdate)
        }
    }, [postId, comment.id])

    const handleReply = async () => {
        if (!replyContent.trim()) return
        setIsSubmitting(true)
        const success = await onReplySubmit(comment.id, replyContent)
        if (success) {
            setReplyContent("")
            setIsReplying(false)
        }
        setIsSubmitting(false)
    }

    const handleLike = async () => {
        if (isLiking) return

        setIsLiking(true)
        const previousLiked = isLiked
        const previousCount = likesCount
        setIsLiked(!previousLiked)
        setLikesCount((prev) => (previousLiked ? Math.max(0, prev - 1) : prev + 1))

        try {
            const result = await likeComment(comment.id, postId)
            if (!result.success) {
                setIsLiked(previousLiked)
                setLikesCount(previousCount)
                toast.error(result.error || "Unable to like comment")
            } else if (typeof result.likesCount === "number") {
                setLikesCount(result.likesCount)
            }
        } catch {
            setIsLiked(previousLiked)
            setLikesCount(previousCount)
            toast.error("Unable to like comment")
        } finally {
            setIsLiking(false)
        }
    }

    const displayName = comment.user ? comment.user.name || "Registered User" : "Anonymous User"

    return (
        <div className="flex flex-col gap-3">
            <div className="flex gap-3 sm:gap-4 p-4 rounded-xl bg-card border border-border">
                <Avatar className="h-9 w-9 shrink-0">
                    <AvatarImage src={comment.user?.image || ""} />
                    <AvatarFallback>
                        {displayName.charAt(0).toUpperCase()}
                    </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-medium text-foreground break-words">
                            {displayName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                            {formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })}
                        </p>
                    </div>
                    <p className="text-sm text-foreground/90 whitespace-pre-wrap break-words pt-1.5 leading-relaxed">
                        {comment.content}
                    </p>

                    <div className="flex items-center gap-4 pt-3">
                        <button
                            type="button"
                            onClick={handleLike}
                            disabled={isLiking}
                            aria-pressed={isLiked}
                            aria-label={`${isLiked ? "Unlike" : "Like"} comment (${likesCount})`}
                            className={cn(
                                "inline-flex items-center gap-1.5 text-xs font-medium tabular-nums transition-colors hover:text-primary",
                                isLiked ? "text-primary" : "text-muted-foreground"
                            )}
                        >
                            <Heart className={cn("h-4 w-4", isLiked && "fill-current")} strokeWidth={1.75} />
                            {likesCount}
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsReplying(!isReplying)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
                        >
                            <Reply className="h-4 w-4" strokeWidth={1.75} />
                            Reply
                        </button>
                    </div>
                </div>
            </div>

            {isReplying && (
                <div className="pl-6 sm:pl-14 pr-2 sm:pr-4">
                    <div className="flex gap-3">
                        <Label htmlFor={replyInputId} className="sr-only">
                            Write a reply
                        </Label>
                        <Textarea
                            id={replyInputId}
                            name="reply"
                            placeholder="Write a reply..."
                            value={replyContent}
                            onChange={(e) => setReplyContent(e.target.value)}
                            className="min-h-[80px] text-sm"
                        />
                    </div>
                    <div className="flex justify-end gap-2 mt-2">
                        <Button variant="ghost" size="sm" onClick={() => setIsReplying(false)}>
                            Cancel
                        </Button>
                        <Button size="sm" onClick={handleReply} disabled={isSubmitting || !replyContent.trim()}>
                            {isSubmitting ? "Replying..." : "Reply"}
                        </Button>
                    </div>
                </div>
            )}

            {comment.replies && comment.replies.length > 0 && (
                <div
                    className={cn(
                        "border-l-2 border-muted space-y-4 mt-2",
                        depth < 3
                            ? "pl-3 sm:pl-6 md:pl-10 ml-2 sm:ml-6"
                            : "pl-2 sm:pl-3 ml-1 sm:ml-2"
                    )}
                >
                    {comment.replies.map((reply) => (
                        <CommentItem
                            key={reply.id}
                            comment={reply}
                            postId={postId}
                            onReplySubmit={onReplySubmit}
                            depth={depth + 1}
                        />
                    ))}
                </div>
            )}
        </div>
    )
}

export default function CommentSection({ postId, initialComments }: CommentSectionProps) {
    const [comments, setComments] = useState<CommentData[]>(initialComments)
    const [newComment, setNewComment] = useState("")
    const [isLoading, setIsLoading] = useState(false)

    const appendComment = useCallback((incoming: CommentData) => {
        setComments((prev) => insertCommentIntoTree(prev, incoming))
    }, [])

    useEffect(() => {
        if (!pusherClient) return

        const channel = pusherClient.subscribe(`post-${postId}`)
        channel.bind("new-comment", appendComment)

        return () => {
            channel.unbind?.("new-comment", appendComment)
            pusherClient?.unsubscribe(`post-${postId}`)
        }
    }, [postId, appendComment])

    const handleReplySubmit = async (parentId: string, content: string) => {
        try {
            const result = await addComment(postId, content, parentId)
            if (result.success && result.comment) {
                appendComment(result.comment)
                return true
            }
            toast.error(result.error || "Failed to post reply")
            return false
        } catch {
            toast.error("Failed to post reply")
            return false
        }
    }

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        if (!newComment.trim()) return

        setIsLoading(true)

        try {
            const result = await addComment(postId, newComment)
            if (result.success && result.comment) {
                appendComment(result.comment)
                setNewComment("")
            } else {
                toast.error(result.error || "Failed to post comment")
            }
        } catch {
            toast.error("Failed to post comment")
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <div className="mt-12 w-full">
            <h2 className="font-heading text-2xl font-medium tracking-tight text-foreground mb-6">
                Comments ({countComments(comments)})
            </h2>

            <form onSubmit={handleSubmit} className="mb-8">
                <Label htmlFor="comment-content" className="sr-only">
                    Write a comment
                </Label>
                <Textarea
                    id="comment-content"
                    name="comment"
                    placeholder="Share your thoughts..."
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    className="mb-4 min-h-[100px]"
                />
                <div className="flex justify-end">
                    <Button type="submit" disabled={isLoading || !newComment.trim()}>
                        {isLoading ? "Posting..." : "Post Comment"}
                    </Button>
                </div>
            </form>

            <div className="space-y-6">
                {comments.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">
                        No comments yet. Be the first to share your thoughts!
                    </p>
                ) : (
                    comments.map((comment) => (
                        <CommentItem
                            key={comment.id}
                            comment={comment}
                            postId={postId}
                            onReplySubmit={handleReplySubmit}
                        />
                    ))
                )}
            </div>
        </div>
    )
}
