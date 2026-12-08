// components/PostCard.tsx
"use client"

import Link from "next/link"
import FallbackImage from "@/components/FallbackImage"
import { formatShortDate } from "@/lib/utils"
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Prisma } from "@prisma/client"
import { Clock, Eye } from "lucide-react"

export type PostWithRelations = Omit<
    Prisma.PostGetPayload<{
        include: {
            author: { select: { name: true; image: true } }
            category: true
        }
    }>,
    "createdAt" | "updatedAt" | "publishedAt" | "content"
> & {
    content?: string
    createdAt: string
    updatedAt: string
    publishedAt: string | null
}

interface PostCardProps {
    post: PostWithRelations
    priority?: boolean
}

export default function PostCard({ post, priority = false }: PostCardProps) {
    const initial = post.title?.trim()?.[0]?.toUpperCase() || "B"

    return (
        <Link
            href={`/blog/${post.slug}`}
            className="block h-full outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl"
        >
            <Card className="p-0 overflow-hidden group h-full flex flex-col border-border bg-card shadow-none transition-colors duration-150 hover:border-foreground/25">
                <div className="relative aspect-video w-full overflow-hidden shrink-0 border-b border-border">
                    <FallbackImage
                        src={post.image}
                        alt={post.title}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        className="object-cover"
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
                                className="bg-background/95 text-foreground border border-border/80 text-xs px-2.5 py-0.5"
                            >
                                {post.category.name}
                            </Badge>
                        </div>
                    )}
                </div>

                <CardHeader className="p-5 pb-3 gap-2">
                    <div className="flex items-center text-xs text-muted-foreground gap-2 tabular-nums whitespace-nowrap">
                        <time dateTime={post.publishedAt || post.createdAt}>
                            {formatShortDate(new Date(post.publishedAt || post.createdAt))}
                        </time>
                        <span className="text-border" aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" strokeWidth={1.5} />
                            {post.readingTime || 5} min
                        </span>
                        <span className="text-border" aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                            <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
                            {post.views || 0}
                        </span>
                    </div>
                    <h3 className="text-lg font-medium line-clamp-2 leading-snug text-foreground group-hover:text-primary transition-colors">
                        {post.title}
                    </h3>
                </CardHeader>

                <CardContent className="px-5 pb-5 flex-1">
                    <p className="text-muted-foreground text-sm line-clamp-2 leading-relaxed">
                        {post.excerpt || "Read the full article for notes and implementation details."}
                    </p>
                </CardContent>

                <CardFooter className="px-5 py-4 border-t border-border bg-transparent mt-auto flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="relative w-7 h-7 rounded-full bg-muted overflow-hidden border border-border shrink-0">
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
                        <span className="text-sm font-medium text-foreground">
                            {post.author.name || "Anonymous"}
                        </span>
                    </div>
                </CardFooter>
            </Card>
        </Link>
    )
}
