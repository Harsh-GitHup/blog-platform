// app/(dashboard)/admin/page.tsx
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { FileText, Users, Eye, MessageSquare, Plus, Settings, Bookmark } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { formatDate } from "@/lib/utils"
import SavedPostsList, { SavedBookmarkItem } from "@/components/admin/SavedPostsList"
import { PostStatusBadge } from "@/components/admin/PostStatusBadge"

export const metadata = {
    title: "Dashboard",
}

export default async function AdminDashboard({
    params,
    searchParams,
}: {
    params: Promise<{ username: string }>
    searchParams: Promise<{ tab?: string }>
}) {
    const session = await getServerSession(authOptions)
    const { username } = await params
    const resolvedSearchParams = await searchParams
    const activeTab = resolvedSearchParams.tab === "saved" ? "saved" : "overview"

    // Check if user is logged in
    if (!session) {
        redirect("/login")
    }

    // Fetch user-specific statistics
    let totalPosts = 0
    let publishedPosts = 0
    let scheduledPosts = 0
    let totalLikes = 0
    let totalComments = 0
    let totalViews = 0
    let recentPosts: any[] = []
    let savedCount = 0
    let savedBookmarks: SavedBookmarkItem[] = []

    try {
        const bookmarkCountQuery = db.bookmark.count({
            where: {
                userId: session.user.id,
                post: { status: 'PUBLISHED' },
            },
        })

        if (activeTab === "saved") {
            const [bookmarksCount, rawBookmarks] = await Promise.all([
                bookmarkCountQuery,
                db.bookmark.findMany({
                    where: {
                        userId: session.user.id,
                        post: { status: 'PUBLISHED' },
                    },
                    orderBy: { createdAt: 'desc' },
                    include: {
                        post: {
                            select: {
                                id: true,
                                title: true,
                                slug: true,
                                excerpt: true,
                                image: true,
                                status: true,
                                publishedAt: true,
                                createdAt: true,
                                readingTime: true,
                                author: { select: { name: true, username: true } },
                                category: { select: { name: true } },
                            },
                        },
                    },
                }),
            ])

            savedCount = bookmarksCount
            savedBookmarks = rawBookmarks
                .filter((b) => b.post && b.post.status === 'PUBLISHED')
                .map((b) => ({
                    id: b.id,
                    createdAt: b.createdAt.toISOString(),
                    post: {
                        id: b.post.id,
                        title: b.post.title,
                        slug: b.post.slug,
                        excerpt: b.post.excerpt,
                        image: b.post.image,
                        publishedAt: b.post.publishedAt ? b.post.publishedAt.toISOString() : null,
                        createdAt: b.post.createdAt.toISOString(),
                        readingTime: b.post.readingTime,
                        author: b.post.author,
                        category: b.post.category,
                    },
                }))
        } else {
            const [postsCount, likesCount, commentsCount, viewsAgg, latest, bookmarksCount] = await Promise.all([
                db.post.groupBy({
                    by: ['status'],
                    where: { authorId: session.user.id },
                    _count: true,
                }),
                db.like.count({
                    where: { post: { authorId: session.user.id } }
                }),
                db.comment.count({
                    where: { post: { authorId: session.user.id } }
                }),
                db.post.aggregate({
                    where: { authorId: session.user.id },
                    _sum: { views: true }
                }),
                db.post.findMany({
                    where: { authorId: session.user.id },
                    take: 5,
                    orderBy: { createdAt: 'desc' },
                    select: {
                        id: true,
                        title: true,
                        status: true,
                        scheduledPublishAt: true,
                        createdAt: true,
                        author: { select: { name: true } },
                    },
                }),
                bookmarkCountQuery,
            ])

            totalPosts = postsCount.reduce((acc, curr) => acc + curr._count, 0)
            publishedPosts = postsCount.find(p => p.status === 'PUBLISHED')?._count || 0
            scheduledPosts = postsCount.find(p => p.status === 'SCHEDULED')?._count || 0
            totalLikes = likesCount
            totalComments = commentsCount
            totalViews = viewsAgg._sum.views || 0
            recentPosts = latest
            savedCount = bookmarksCount
        }
    } catch (error) {
        console.error("DASHBOARD_STATS_ERROR: Database error occurred:", error)
    }

    const statCards = [
        {
            title: "Total Posts",
            value: totalPosts,
            subtext: `${publishedPosts} published${scheduledPosts > 0 ? ` · ${scheduledPosts} scheduled` : ""}`,
            icon: FileText,
        },
        { title: "Total Likes", value: totalLikes, subtext: "On your posts", icon: Users },
        { title: "Total Views", value: totalViews, subtext: "Across all posts", icon: Eye },
        { title: "Comments", value: totalComments, subtext: "User interactions", icon: MessageSquare },
    ]

    return (
        <div className="space-y-8 py-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-6">
                <div>
                    <h1 className="text-3xl font-heading font-medium tracking-tight text-foreground">
                        Dashboard Overview
                    </h1>
                    <p className="text-muted-foreground mt-1 text-sm">
                        Account overview for {session.user.name || username}
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <Button variant="outline" size="sm" asChild className="gap-2">
                        <Link href={`/${username}/settings`}>
                            <Settings className="w-4 h-4" />
                            Settings
                        </Link>
                    </Button>
                    <Button size="sm" asChild className="gap-2">
                        <Link href={`/${username}/posts/new`}>
                            <Plus className="w-4 h-4" />
                            New Post
                        </Link>
                    </Button>
                </div>
            </div>

            {/* Dashboard Tabs */}
            <div
                role="tablist"
                aria-label="Dashboard sections"
                className="inline-flex max-w-full flex-wrap items-center gap-1 p-1 rounded-full liquid-glass"
            >
                <Link
                    href={`/${username}`}
                    role="tab"
                    aria-selected={activeTab === "overview"}
                    className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
                        activeTab === "overview"
                            ? "bg-background/90 dark:bg-white/10 text-foreground shadow-sm border border-white/40 dark:border-white/10"
                            : "text-muted-foreground hover:text-foreground"
                    }`}
                >
                    Overview
                </Link>
                <Link
                    href={`/${username}?tab=saved`}
                    role="tab"
                    aria-selected={activeTab === "saved"}
                    className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
                        activeTab === "saved"
                            ? "bg-background/90 dark:bg-white/10 text-foreground shadow-sm border border-white/40 dark:border-white/10"
                            : "text-muted-foreground hover:text-foreground"
                    }`}
                >
                    <Bookmark className="w-4 h-4" strokeWidth={1.75} />
                    <span>Saved Posts</span>
                    {savedCount > 0 && (
                        <span className="text-xs px-1.5 py-0.5 rounded-md bg-primary/10 text-primary font-medium tabular-nums">
                            {savedCount}
                        </span>
                    )}
                </Link>
            </div>

            {activeTab === "saved" ? (
                <SavedPostsList initialBookmarks={savedBookmarks} />
            ) : (
                <>
                    {/* Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {statCards.map((stat, index) => {
                    const Icon = stat.icon
                    return (
                        <div key={index} className="p-5 rounded-[22px] liquid-glass transition-transform duration-200 hover:-translate-y-0.5">
                            <div className="flex items-start justify-between">
                                <div>
                                    <p className="text-sm font-medium text-muted-foreground mb-1">{stat.title}</p>
                                    <h3 className="text-3xl font-medium tabular-nums tracking-tight text-foreground">{stat.value.toLocaleString()}</h3>
                                </div>
                                <div className="p-2.5 rounded-xl bg-primary/10 text-primary border border-primary/15">
                                    <Icon className="w-4 h-4" strokeWidth={1.75} />
                                </div>
                            </div>
                            <p className="text-xs text-muted-foreground mt-4 tabular-nums">{stat.subtext}</p>
                        </div>
                    )
                })}
            </div>

            {/* Recent Activity Table */}
            <div className="rounded-[24px] liquid-glass-reading overflow-hidden">
                <div className="p-6 border-b border-border flex items-center justify-between">
                    <h2 className="text-base font-medium text-foreground">Recent Posts</h2>
                    <Link href={`/${username}/posts`} className="text-sm text-primary hover:underline font-medium">
                        View all
                    </Link>
                </div>
                {recentPosts.length > 0 ? (
                    <>
                        <div className="md:hidden divide-y divide-border">
                            {recentPosts.map((post) => (
                                <div key={post.id} className="p-4 space-y-2.5">
                                    <div className="flex items-start justify-between gap-3">
                                        <p className="font-medium text-foreground leading-snug break-words min-w-0">
                                            {post.title}
                                        </p>
                                        <div className="shrink-0">
                                            <PostStatusBadge
                                                status={post.status}
                                                scheduledPublishAt={post.scheduledPublishAt}
                                            />
                                        </div>
                                    </div>
                                    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                                        <span className="truncate">{post.author?.name || "Unknown"}</span>
                                        <span className="tabular-nums shrink-0">{formatDate(post.createdAt)}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-sm text-left">
                                <thead className="text-xs text-muted-foreground bg-muted/50 border-b border-border">
                                    <tr>
                                        <th className="px-6 py-3 font-medium">Title</th>
                                        <th className="px-6 py-3 font-medium">Author</th>
                                        <th className="px-6 py-3 font-medium">Status</th>
                                        <th className="px-6 py-3 font-medium">Date</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {recentPosts.map((post) => (
                                        <tr key={post.id} className="hover:bg-muted/30 transition-colors">
                                            <td className="px-6 py-4 font-medium text-foreground">
                                                {post.title}
                                            </td>
                                            <td className="px-6 py-4 text-muted-foreground">
                                                {post.author?.name || "Unknown"}
                                            </td>
                                            <td className="px-6 py-4">
                                                <PostStatusBadge
                                                    status={post.status}
                                                    scheduledPublishAt={post.scheduledPublishAt}
                                                />
                                            </td>
                                            <td className="px-6 py-4 text-muted-foreground whitespace-nowrap">
                                                {formatDate(post.createdAt)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </>
                ) : (
                    <div className="p-8 text-center text-muted-foreground text-sm">
                        No recent posts found. Get started by creating your first article!
                    </div>
                )}
            </div>
                </>
            )}
        </div>
    )
}