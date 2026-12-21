"use client"

import { motion, useScroll, useSpring, useReducedMotion } from "framer-motion"
import { MessageSquare } from "lucide-react"
import LikeButton from "@/components/blog/LikeButton"
import BookmarkButton from "@/components/blog/BookmarkButton"

interface ReaderChromeProps {
    postId: string
    initialLikes: number
    initialIsLiked: boolean
    initialIsBookmarked: boolean
    isAuthenticated: boolean
    commentsCount: number
}

export function ReaderChrome({
    postId,
    initialLikes,
    initialIsLiked,
    initialIsBookmarked,
    isAuthenticated,
    commentsCount,
}: ReaderChromeProps) {
    const shouldReduceMotion = useReducedMotion()
    const { scrollYProgress } = useScroll()
    const scaleX = useSpring(scrollYProgress, {
        stiffness: 220,
        damping: 32,
        restDelta: 0.001,
    })

    return (
        <>
            <motion.div
                aria-hidden="true"
                style={{ scaleX: shouldReduceMotion ? scrollYProgress : scaleX }}
                className="fixed top-0 left-0 right-0 h-[3px] origin-left z-[60] bg-gradient-to-r from-primary via-sky-400 to-indigo-500"
            />

            <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 max-w-[calc(100vw-1.5rem)]">
                <div className="liquid-glass rounded-full px-2.5 sm:px-3.5 py-2 flex items-center gap-1.5 sm:gap-2">
                    <LikeButton
                        postId={postId}
                        initialLikes={initialLikes}
                        initialIsLiked={initialIsLiked}
                    />
                    <BookmarkButton
                        postId={postId}
                        initialIsBookmarked={initialIsBookmarked}
                        isAuthenticated={isAuthenticated}
                    />
                    <a
                        href="#comments"
                        aria-label={`Jump to comments (${commentsCount})`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors tabular-nums whitespace-nowrap"
                    >
                        <MessageSquare className="w-4 h-4" strokeWidth={1.75} />
                        <span>{commentsCount}</span>
                    </a>
                </div>
            </div>
        </>
    )
}
