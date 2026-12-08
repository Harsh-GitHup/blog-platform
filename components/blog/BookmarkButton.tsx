"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Bookmark } from "lucide-react"
import toast from "react-hot-toast"
import { Button } from "@/components/ui/button"
import { toggleBookmark } from "@/app/actions/post-interactions"

interface BookmarkButtonProps {
    postId: string
    initialIsBookmarked: boolean
    isAuthenticated: boolean
}

export default function BookmarkButton({
    postId,
    initialIsBookmarked,
    isAuthenticated,
}: BookmarkButtonProps) {
    const router = useRouter()
    const [isBookmarked, setIsBookmarked] = useState(initialIsBookmarked)
    const [isLoading, setIsLoading] = useState(false)

    useEffect(() => {
        setIsBookmarked(initialIsBookmarked)
    }, [initialIsBookmarked])

    const handleToggle = async () => {
        if (!isAuthenticated) {
            toast.error("Please sign in to save posts")
            router.push("/login")
            return
        }

        const previous = isBookmarked
        setIsBookmarked(!previous)
        setIsLoading(true)

        try {
            const result = await toggleBookmark(postId)
            if (result.success) {
                setIsBookmarked(result.action === "saved")
                toast.success(
                    result.action === "saved"
                        ? "Post saved to your bookmarks"
                        : "Removed from saved posts"
                )
                router.refresh()
            } else {
                setIsBookmarked(previous)
                toast.error(result.error || "Failed to toggle bookmark")
            }
        } catch {
            setIsBookmarked(previous)
            toast.error("Failed to toggle bookmark")
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <Button
            type="button"
            variant={isBookmarked ? "default" : "outline"}
            size="sm"
            onClick={handleToggle}
            disabled={isLoading}
            aria-pressed={isBookmarked}
            aria-label={isBookmarked ? "Remove bookmark" : "Save post"}
            className={`flex items-center gap-2 transition-colors ${
                isBookmarked ? "bg-primary hover:bg-primary/90 text-primary-foreground" : ""
            }`}
        >
            <Bookmark className={`h-4 w-4 ${isBookmarked ? "fill-current" : ""}`} strokeWidth={1.75} />
            <span>{isBookmarked ? "Saved" : "Save"}</span>
        </Button>
    )
}
