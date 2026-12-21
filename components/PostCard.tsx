// components/PostCard.tsx
"use client"

import Link from "next/link"
import FallbackImage from "@/components/FallbackImage"
import { formatShortDate, cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Prisma } from "@prisma/client"
import { Clock, Eye } from "lucide-react"

export type PostWithRelations = Omit<
    Prisma.PostGetPayload<{
        include: {
            author: { select: { name: true; image: true } }
            category: true
            tags: true
        }
    }>,
    "createdAt" | "updatedAt" | "publishedAt" | "content" | "tags"
> & {
    content?: string
    tags?: Array<{ id: string; name: string }>
    createdAt: string
    updatedAt: string
    publishedAt: string | null
}

interface PostCardProps {
    post: PostWithRelations
    priority?: boolean
    featured?: boolean
}

export default function PostCard({ post, priority = false, featured = false }: PostCardProps) {
    const initial = post.title?.trim()?.[0]?.toUpperCase() || "B"
    const visibleTags = (post.tags ?? []).slice(0, 2)

    return (
        <Link
            href={`/blog/${post.slug}`}
            className="group block h-full outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-[26px]"
        >
            <article
                className={cn(
                    "h-full overflow-hidden rounded-[26px] liquid-glass transition-transform duration-300 ease-out group-hover:-translate-y-1 flex flex-col",
                    featured && "md:grid md:grid-cols-12"
                )}
            >
                <div className={cn("p-2.5 pb-0", featured && "md:col-span-6 md:p-3")}>
                    <div
                        className={cn(
                            "relative aspect-video w-full overflow-hidden rounded-[18px] border border-white/25 dark:border-white/10",
                            featured && "md:h-full md:min-h-[260px]"
                        )}
                    >
                        <FallbackImage
                            src={post.image}
                            alt={post.title}
                            fill
                            sizes={featured ? "(max-width: 768px) 100vw, 50vw" : "(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"}
                            className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                            priority={priority}
                            fallback={
                                <div className="w-full h-full editorial-placeholder flex items-center justify-center" aria-hidden="true">
                                    <span className="font-heading text-4xl font-normal text-muted-foreground/70 select-none">
                                        {initial}
                                    </span>
                                </div>
                            }
                        />
                        {post.category && (
                            <div className="absolute top-3 left-3 z-10">
                                <Badge
                                    variant="secondary"
                                    className="rounded-full px-3 py-0.5 text-xs backdrop-blur-md bg-background/80 dark:bg-zinc-900/80 border border-white/40 dark:border-white/15 text-foreground"
                                >
                                    {post.category.name}
                                </Badge>
                            </div>
                        )}
                    </div>
                </div>

                <div className={cn("flex-1 flex flex-col justify-between", featured && "md:col-span-6")}>
                    <div className="p-5 flex-1 flex flex-col gap-3">
                        <div className="flex flex-wrap items-center text-xs text-muted-foreground gap-2 tabular-nums">
                            <time dateTime={post.publishedAt || post.createdAt}>
                                {formatShortDate(new Date(post.publishedAt || post.createdAt))}
                            </time>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5" strokeWidth={1.6} />
                                {post.readingTime || 5} min
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                                <Eye className="w-3.5 h-3.5" strokeWidth={1.6} />
                                {post.views || 0}
                            </span>
                        </div>

                        <h3
                            className={cn(
                                "font-heading font-medium line-clamp-2 leading-snug text-foreground group-hover:text-primary transition-colors",
                                featured ? "text-2xl md:text-3xl" : "text-xl"
                            )}
                        >
                            {post.title}
                        </h3>

                        <p className="text-muted-foreground text-sm line-clamp-2 leading-relaxed flex-1">
                            {post.excerpt || "Read the full article for notes and implementation details."}
                        </p>

                        {visibleTags.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                                {visibleTags.map((tag) => (
                                    <span
                                        key={tag.id}
                                        className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/15"
                                    >
                                        #{tag.name}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>

                    <footer className="px-5 py-3.5 border-t border-white/30 dark:border-white/10 bg-white/25 dark:bg-white/[0.02] flex items-center gap-3">
                        <div className="relative w-7 h-7 rounded-full bg-muted overflow-hidden border border-white/50 dark:border-white/15 shrink-0">
                            <FallbackImage
                                src={post.author.image}
                                alt={post.author.name || "Author"}
                                fill
                                sizes="28px"
                                className="object-cover"
                                fallback={
                                    <div className="w-full h-full flex items-center justify-center text-xs font-medium text-muted-foreground">
                                        {(post.author.name || "A")[0].toUpperCase()}
                                    </div>
                                }
                            />
                        </div>
                        <span className="text-sm font-medium text-foreground truncate">
                            {post.author.name || "Anonymous"}
                        </span>
                    </footer>
                </div>
            </article>
        </Link>
    )
}
