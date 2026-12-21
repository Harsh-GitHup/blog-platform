// app/blog/[slug]/page.tsx
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { notFound } from "next/navigation"
import { formatDate } from "@/lib/utils"
import FallbackImage from "@/components/FallbackImage"
import { ReaderChrome } from "@/components/blog/ReaderChrome"
import CommentSection, { CommentData } from "@/components/blog/CommentSection"
import ViewTracker from "@/components/blog/ViewTracker"
import { isPostPubliclyVisible } from "@/app/actions/post-visibility"
import { getReadOnlyInteractionActor } from "@/lib/interaction-session"
import { sanitizePostContent } from "@/lib/sanitize"
import { Eye } from "lucide-react"

interface PostPageProps {
    params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: PostPageProps) {
    const { slug } = await params
    try {
        const post = await db.post.findUnique({
            where: { slug },
            select: {
                title: true,
                excerpt: true,
                image: true,
                publishedAt: true,
                status: true,
                scheduledPublishAt: true,
                author: { select: { name: true } },
            },
        })
        if (!isPostPubliclyVisible(post)) return { title: "Post Not Found" }
        const description = post!.excerpt || "Read this article on Blogify."
        return {
            title: post!.title,
            description,
            alternates: {
                canonical: `/blog/${slug}`,
            },
            openGraph: {
                type: "article",
                title: post!.title,
                description,
                publishedTime: post!.publishedAt?.toISOString(),
                authors: post!.author?.name ? [post!.author.name] : undefined,
                images: post!.image ? [{ url: post!.image, alt: post!.title }] : undefined,
            },
            twitter: {
                card: "summary_large_image",
                title: post!.title,
                description,
                images: post!.image ? [post!.image] : undefined,
            },
        }
    } catch {
        return { title: "Post Not Found" }
    }
}

export default async function PostPage({ params }: PostPageProps) {
    const { slug } = await params
    const post = await db.post.findUnique({
        where: { slug },
        include: {
            author: { select: { name: true, image: true } },
            category: true,
            tags: true,
            comments: {
                orderBy: { createdAt: "asc" },
                select: {
                    id: true,
                    content: true,
                    createdAt: true,
                    parentId: true,
                    user: { select: { name: true, image: true } },
                    likes: { select: { sessionId: true } },
                },
            },
            _count: {
                select: { likes: true },
            },
        },
    })

    if (!post) notFound()

    const session = await getServerSession(authOptions)
    if (!isPostPubliclyVisible(post)) {
        if (!session || session.user.id !== post.authorId) {
            notFound()
        }
    }

    const viewerActor = await getReadOnlyInteractionActor()

    const [existingBookmark, existingLike] = await Promise.all([
        session?.user?.id
            ? db.bookmark.findUnique({
                  where: {
                      userId_postId: {
                          userId: session.user.id,
                          postId: post.id,
                      },
                  },
                  select: { id: true },
              })
            : Promise.resolve(null),
        viewerActor
            ? db.like.findFirst({
                  where: {
                      postId: post.id,
                      sessionId: viewerActor.sessionId,
                  },
                  select: { id: true },
              })
            : Promise.resolve(null),
    ])

    // Build client-safe comment tree without exposing sessionId or userId.
    const commentMap = new Map<string, CommentData>()
    post.comments.forEach((c) => {
        commentMap.set(c.id, {
            id: c.id,
            content: c.content,
            createdAt: c.createdAt,
            parentId: c.parentId,
            user: c.user,
            likesCount: c.likes.length,
            isLiked: Boolean(
                viewerActor && c.likes.some((l) => l.sessionId === viewerActor.sessionId)
            ),
            replies: [],
        })
    })

    const rootComments: CommentData[] = []
    post.comments.forEach((c) => {
        const node = commentMap.get(c.id)
        if (!node) return
        if (c.parentId) {
            const parent = commentMap.get(c.parentId)
            if (parent) {
                parent.replies = [...(parent.replies ?? []), node]
            } else {
                rootComments.push(node)
            }
        } else {
            rootComments.push(node)
        }
    })

    rootComments.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )

    return (
        <article className="max-w-3xl mx-auto py-8 pb-24 space-y-8">
            {post.status === "PUBLISHED" && <ViewTracker slug={post.slug} />}
            <ReaderChrome
                postId={post.id}
                initialLikes={post._count.likes}
                initialIsLiked={Boolean(existingLike)}
                initialIsBookmarked={Boolean(existingBookmark)}
                isAuthenticated={Boolean(session?.user?.id)}
                commentsCount={post.comments.length}
            />

            <div className="liquid-glass-reading rounded-[28px] sm:rounded-[32px] p-5 sm:p-10 md:p-12">
                <header className="mb-8 space-y-5 border-b border-border/60 pb-8">
                    {post.category && (
                        <div>
                            <span className="inline-block text-xs font-medium text-primary bg-primary/10 border border-primary/15 px-3 py-1 rounded-full">
                                {post.category.name}
                            </span>
                        </div>
                    )}

                    <h1 className="text-3xl sm:text-4xl md:text-[2.75rem] font-heading font-medium leading-[1.12] tracking-[-0.025em] text-balance text-foreground">
                        {post.title}
                    </h1>

                    {post.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                            {post.tags.map((tag) => (
                                <span
                                    key={tag.id}
                                    className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-muted/70 text-muted-foreground border border-border/60"
                                >
                                    #{tag.name}
                                </span>
                            ))}
                        </div>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                        <div className="flex items-center gap-3">
                            <div className="relative w-10 h-10 rounded-full overflow-hidden shrink-0 border border-white/40 dark:border-white/15 bg-muted flex items-center justify-center">
                                <FallbackImage
                                    src={post.author?.image}
                                    alt={post.author?.name || "Author"}
                                    fill
                                    sizes="40px"
                                    className="object-cover"
                                    fallback={
                                        <span aria-hidden="true" className="text-sm font-medium text-muted-foreground">
                                            {(post.author?.name || "A")[0].toUpperCase()}
                                        </span>
                                    }
                                />
                            </div>
                            <div className="min-w-0">
                                <p className="text-sm font-medium text-foreground truncate">{post.author?.name || "Anonymous"}</p>
                                <p className="text-xs text-muted-foreground">Author</p>
                            </div>
                        </div>

                        <div className="text-xs font-medium text-muted-foreground flex flex-wrap items-center gap-2 tabular-nums">
                            <span>{formatDate(post.publishedAt || post.createdAt)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{post.readingTime || 5} min read</span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1.5">
                                <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                                {post.views} views
                            </span>
                        </div>
                    </div>
                </header>

                <div className="relative aspect-video w-full rounded-[20px] overflow-hidden mb-10 border border-white/30 dark:border-white/10 bg-muted">
                    <FallbackImage
                        src={post.image}
                        alt={post.title}
                        fill
                        sizes="(max-width: 768px) 100vw, 800px"
                        className="object-cover"
                        priority
                        fallback={
                            <div aria-hidden="true" className="w-full h-full editorial-placeholder flex items-center justify-center text-muted-foreground">
                                <span className="font-heading text-3xl text-muted-foreground/70 select-none">
                                    {post.title[0]?.toUpperCase() || "B"}
                                </span>
                            </div>
                        }
                    />
                </div>

                <div
                    className="prose prose-lg dark:prose-invert max-w-none break-words [&_pre]:overflow-x-auto [&_table]:block [&_table]:overflow-x-auto"
                    dangerouslySetInnerHTML={{ __html: sanitizePostContent(post.content) }}
                />

                <hr className="my-10 border-border/60" />

                <section>
                    <h2 className="text-base font-medium mb-2 text-foreground">About the Author</h2>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                        {post.author.name || "The author"} writes about software, tooling, and technical architecture.
                    </p>
                </section>
            </div>

            <section id="comments" className="liquid-glass-reading rounded-[28px] p-5 sm:p-8 scroll-mt-24">
                <CommentSection postId={post.id} initialComments={rootComments} />
            </section>
        </article>
    )
}