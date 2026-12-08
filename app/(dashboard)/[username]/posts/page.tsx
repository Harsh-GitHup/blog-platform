import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { redirect } from "next/navigation"
import { Prisma } from "@prisma/client"
import { db } from "@/lib/db"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Plus, ArrowLeft, Eye, Pencil, ChevronsUpDown } from "lucide-react"
import { formatDate } from "@/lib/utils"
import { DeletePostButton } from "@/components/admin/DeletePostButton"
import { PostStatusBadge } from "@/components/admin/PostStatusBadge"

export const metadata = {
    title: "Manage Posts",
}

const SortHeader = ({ field, label, currentSort, currentDir, username }: { field: string, label: string, currentSort: string, currentDir: string, username: string }) => {
    const isActive = currentSort === field
    const nextDir = isActive && currentDir === 'asc' ? 'desc' : 'asc'
    return (
        <th className="px-6 py-4 font-medium group cursor-pointer transition-colors hover:text-foreground">
            <Link href={`/${username}/posts?sort=${field}&dir=${nextDir}`} className="flex items-center gap-1.5 w-fit select-none">
                {label}
                <ChevronsUpDown className={`w-3.5 h-3.5 transition-opacity ${isActive ? 'opacity-100 text-foreground' : 'opacity-0 group-hover:opacity-100 text-muted-foreground'}`} />
            </Link>
        </th>
    )
}

export default async function AdminPostsPage({ 
    params,
    searchParams 
}: { 
    params: Promise<{ username: string }>,
    searchParams: Promise<{ sort?: string, dir?: string }>
}) {
    const session = await getServerSession(authOptions)
    const { username } = await params
    const resolvedSearchParams = await searchParams
    const sort = resolvedSearchParams.sort || 'createdAt'
    const dir = resolvedSearchParams.dir || 'desc'

    if (!session) {
        redirect("/login")
    }

    let orderBy: Prisma.PostOrderByWithRelationInput = { createdAt: 'desc' }
    if (sort === 'title') {
        orderBy = { title: dir === 'asc' ? 'asc' : 'desc' }
    } else if (sort === 'status') {
        orderBy = { status: dir === 'asc' ? 'asc' : 'desc' }
    } else if (sort === 'createdAt') {
        orderBy = { createdAt: dir === 'asc' ? 'asc' : 'desc' }
    }

    // Fetch all posts ordered by creation date, filtered by current user (never select password hash)
    const posts = await db.post.findMany({
        where: { authorId: session.user.id },
        orderBy,
        select: {
            id: true,
            title: true,
            slug: true,
            status: true,
            scheduledPublishAt: true,
            createdAt: true,
            author: { select: { name: true } },
        },
    })

    return (
        <div className="space-y-8 py-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-6">
                <div className="flex items-center gap-3">
                    <Button variant="ghost" size="icon" asChild>
                        <Link href={`/${username}`} aria-label="Back to dashboard">
                            <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
                        </Link>
                    </Button>
                    <div>
                        <h1 className="text-3xl font-heading font-medium tracking-tight text-foreground">All Posts</h1>
                        <p className="text-muted-foreground mt-1 text-sm">Manage drafts, scheduled entries, and published articles.</p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <Button size="sm" asChild className="gap-2">
                        <Link href={`/${username}/posts/new`}>
                            <Plus className="w-4 h-4" strokeWidth={1.75} />
                            New Post
                        </Link>
                    </Button>
                </div>
            </div>

            <div className="rounded-xl border border-border bg-card overflow-hidden">
                {posts.length > 0 ? (
                    <>
                        <div className="md:hidden divide-y divide-border">
                            <div className="px-4 py-2.5 bg-muted/50 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                <span className="font-medium">Sort:</span>
                                {(['title', 'status', 'createdAt'] as const).map((field) => {
                                    const label = field === 'createdAt' ? 'Date' : field === 'title' ? 'Title' : 'Status'
                                    const isActive = sort === field
                                    const nextDir = isActive && dir === 'asc' ? 'desc' : 'asc'
                                    return (
                                        <Link
                                            key={field}
                                            href={`/${username}/posts?sort=${field}&dir=${nextDir}`}
                                            className={`px-2 py-1 rounded-md border transition-colors ${isActive ? 'border-primary/40 bg-background text-foreground font-medium' : 'border-transparent hover:text-foreground'}`}
                                        >
                                            {label}
                                        </Link>
                                    )
                                })}
                            </div>
                            {posts.map((post) => (
                                <div key={post.id} className="p-4 space-y-3">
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
                                        <span className="tabular-nums">{formatDate(post.createdAt)}</span>
                                        <div className="flex items-center gap-1">
                                            <Button
                                                variant="ghost"
                                                size="icon-sm"
                                                asChild
                                                className="text-muted-foreground hover:text-primary"
                                            >
                                                <Link href={`/${username}/posts/${post.id}/edit`} aria-label={`Edit ${post.title}`}>
                                                    <Pencil className="w-4 h-4" strokeWidth={1.75} />
                                                </Link>
                                            </Button>
                                            {post.status === "PUBLISHED" && (
                                                <Button
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    asChild
                                                    className="text-muted-foreground hover:text-primary"
                                                >
                                                    <Link href={`/blog/${post.slug}`} aria-label={`View ${post.title}`}>
                                                        <Eye className="w-4 h-4" strokeWidth={1.75} />
                                                    </Link>
                                                </Button>
                                            )}
                                            <DeletePostButton id={post.id} postTitle={post.title} />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-sm text-left">
                                <thead className="text-xs text-muted-foreground bg-muted/50 border-b border-border">
                                    <tr>
                                        <SortHeader field="title" label="Title" currentSort={sort} currentDir={dir} username={username} />
                                        <th className="px-6 py-3 font-medium">Author</th>
                                        <SortHeader field="status" label="Status" currentSort={sort} currentDir={dir} username={username} />
                                        <SortHeader field="createdAt" label="Date Created" currentSort={sort} currentDir={dir} username={username} />
                                        <th className="px-6 py-3 font-medium text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {posts.map((post) => (
                                        <tr key={post.id} className="hover:bg-muted/30 transition-colors group/row">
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
                                            <td className="px-6 py-4 text-muted-foreground tabular-nums whitespace-nowrap">
                                                {formatDate(post.createdAt)}
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex items-center justify-end gap-1 sm:opacity-70 sm:group-hover/row:opacity-100 transition-opacity">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        asChild
                                                        className="text-muted-foreground hover:text-primary"
                                                    >
                                                        <Link href={`/${username}/posts/${post.id}/edit`} aria-label={`Edit ${post.title}`}>
                                                            <Pencil className="w-4 h-4" strokeWidth={1.75} />
                                                        </Link>
                                                    </Button>
                                                    {post.status === "PUBLISHED" && (
                                                        <Button
                                                            variant="ghost"
                                                            size="icon-sm"
                                                            asChild
                                                            className="text-muted-foreground hover:text-primary"
                                                        >
                                                            <Link href={`/blog/${post.slug}`} aria-label={`View ${post.title}`}>
                                                                <Eye className="w-4 h-4" strokeWidth={1.75} />
                                                            </Link>
                                                        </Button>
                                                    )}
                                                    <DeletePostButton id={post.id} postTitle={post.title} />
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </>
                ) : (
                    <div className="p-12 text-center text-muted-foreground flex flex-col items-center justify-center">
                        <div className="w-12 h-12 bg-muted rounded-lg flex items-center justify-center mb-4">
                            <Plus className="w-5 h-5 text-muted-foreground" strokeWidth={1.5} />
                        </div>
                        <p className="text-base font-medium text-foreground mb-1">No posts yet</p>
                        <p className="text-sm">Create an article to start building your archive.</p>
                        <Button asChild className="mt-6">
                            <Link href={`/${username}/posts/new`}>Create New Post</Link>
                        </Button>
                    </div>
                )}
            </div>
        </div>
    )
}
