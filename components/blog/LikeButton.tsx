"use client"

import { useState, useEffect } from "react"
import { Heart } from "lucide-react"
import { Button } from "@/components/ui/button"
import { pusherClient } from "@/lib/pusher"
import { likePost } from "@/app/actions/post-interactions"
import toast from "react-hot-toast"

interface LikeButtonProps {
    postId: string
    initialLikes: number
    initialIsLiked: boolean
}

export default function LikeButton({ postId, initialLikes, initialIsLiked }: LikeButtonProps) {
    const [likes, setLikes] = useState(initialLikes)
    const [isLiked, setIsLiked] = useState(initialIsLiked)
    const [isLoading, setIsLoading] = useState(false)

    useEffect(() => {
        if (!pusherClient) return

        const channel = pusherClient.subscribe(`post-${postId}`)
        const handleLikeUpdate = (data: { action?: "like" | "unlike"; likesCount?: number }) => {
            if (typeof data.likesCount === "number") {
                setLikes(data.likesCount)
            }
        }

        channel.bind("like-update", handleLikeUpdate)

        return () => {
            channel.unbind?.("like-update", handleLikeUpdate)
            pusherClient?.unsubscribe(`post-${postId}`)
        }
    }, [postId])

    const handleLike = async () => {
        if (isLoading) return

        setIsLoading(true)

        const previousIsLiked = isLiked
        const previousLikes = likes
        const action = previousIsLiked ? "unlike" : "like"
        setIsLiked(!previousIsLiked)
        setLikes((prev) => (action === "like" ? prev + 1 : Math.max(0, prev - 1)))

        try {
            const result = await likePost(postId)
            if (!result.success) {
                setIsLiked(previousIsLiked)
                setLikes(previousLikes)
                toast.error(result.error || "Unable to update like right now")
            } else if (typeof result.likesCount === "number") {
                setLikes(result.likesCount)
            }
        } catch {
            setIsLiked(previousIsLiked)
            setLikes(previousLikes)
            toast.error("Unable to update like right now")
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <div className="flex items-center gap-2">
            <Button
                variant={isLiked ? "default" : "outline"}
                size="sm"
                onClick={handleLike}
                disabled={isLoading}
                className={`flex items-center gap-2 transition-colors ${
                    isLiked ? "bg-destructive hover:bg-destructive/90 text-destructive-foreground border-transparent" : ""
                }`}
            >
                <Heart className={`h-4 w-4 ${isLiked ? "fill-current" : ""}`} strokeWidth={1.75} />
                <span>{isLiked ? "Liked" : "Like"}</span>
            </Button>
            <span className="text-sm text-muted-foreground font-medium tabular-nums">
                {likes} {likes === 1 ? "like" : "likes"}
            </span>
        </div>
    )
}
