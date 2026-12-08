"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Bookmark, ArrowRight, Trash2, Clock } from "lucide-react"
import toast from "react-hot-toast"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { formatShortDate } from "@/lib/utils"
import { toggleBookmark } from "@/app/actions/post-interactions"

export interface SavedBookmarkItem {
    id: string
    createdAt: string
    post: {
        id: string
        title: string
        slug: string
        excerpt: string | null
        image: string | null
        publishedAt: string | null
        createdAt: string
        readingTime: number | null
        author: {
            name: string | null
            username: string | null
        }
        category: {
            name: string
        } | null
    }
}

export default function SavedPostsList({
    initialBookmarks,
}: {
    initialBookmarks: SavedBookmarkItem[]
}) {
    const router = useRouter()
    const [bookmarks, setBookmarks] = useState<SavedBookmarkItem[]>(initialBookmarks)
    const [removingIds, setRemovingIds] = useState<string[]>([])

    useEffect(() => {
        setBookmarks(initialBookmarks)
    }, [initialBookmarks])

    const handleRemove = async (postId: string) => {
        setRemovingIds((prev) => [...prev, postId])
        try {
            const res = await toggleBookmark(postId)
            if (res.success) {
                setBookmarks((prev) => prev.filter((item) => item.post.id !== postId))
                toast.success("Removed from saved posts")
                router.refresh()
            } else {
                toast.error(res.error || "Failed to remove bookmark")
            }
        } catch {
            toast.error("Failed to remove bookmark")
        } finally {
            setRemovingIds((prev) => prev.filter((id) => id !== postId))
        }
    }

    if (bookmarks.length === 0) {
        return (
            <div className="rounded-xl border border-border bg-card p-12 text-center flex flex-col items-center justify-center">
                <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center mb-4">
                    <Bookmark className="w-5 h-5 text-muted-foreground" />
                </div>
                <h2 className="text-xl font-semibold text-foreground mb-2">
                    No saved posts yet
                </h2>
                <p className="text-sm text-muted-foreground max-w-md mb-6">
                    Bookmark articles while reading to keep a personal reading list right here in your dashboard.
                </p>
                <Button asChild className="gap-2">
                    <Link href="/blog">
                        Explore Articles
                        <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                    </Link>
                </Button>
            </div>
        )
    }

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {bookmarks.map((item) => {
                const { post } = item
                const displayDate = formatShortDate(post.publishedAt || post.createdAt)
                const isRemoving = removingIds.includes(post.id)

                return (
                    <article
                        key={item.id}
                        className="rounded-xl border border-border bg-card p-6 flex flex-col justify-between gap-4 hover:border-foreground/25 transition-colors"
                    >
                        <div className="space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                                <div className="flex items-center gap-2">
                                    {post.category && (
                                        <Badge variant="secondary" className="text-xs">
                                            {post.category.name}
                                        </Badge>
                                    )}
                                    <span>{displayDate}</span>
                                </div>
                                <span className="flex items-center gap-1">
                                    <Clock className="w-3.5 h-3.5" strokeWidth={1.5} />
                                    {post.readingTime || 5} min
                                </span>
                            </div>

                            <h3 className="text-lg font-medium leading-snug">
                                <Link
                                    href={`/blog/${post.slug}`}
                                    className="hover:text-primary transition-colors"
                                >
                                    {post.title}
                                </Link>
                            </h3>

                            {post.excerpt && (
                                <p className="text-sm text-muted-foreground line-clamp-2">
                                    {post.excerpt}
                                </p>
                            )}
                        </div>

                        <div className="pt-4 border-t border-border/50 flex items-center justify-between gap-3">
                            <span className="text-xs text-muted-foreground font-medium">
                                By {post.author?.name || "Anonymous"}
                            </span>
                            <div className="flex items-center gap-2">
                                <Button variant="ghost" size="sm" asChild>
                                    <Link href={`/blog/${post.slug}`}>Read</Link>
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleRemove(post.id)}
                                    disabled={isRemoving}
                                    aria-label={`Remove ${post.title} from saved posts`}
                                    className="gap-1.5 text-muted-foreground hover:text-destructive hover:border-destructive/40"
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>{isRemoving ? "Removing..." : "Remove"}</span>
                                </Button>
                            </div>
                        </div>
                    </article>
                )
            })}
        </div>
    )
}
