import { getPublishedPosts, getCategories } from "@/lib/actions/post.actions"
import PostCard from "@/components/PostCard"
import BlogSearch from "@/components/BlogSearch"
import { Suspense } from "react"
import { Skeleton } from "@/components/ui/skeleton"

export const revalidate = 3600

export const metadata = {
    title: "Explore",
}

export default async function BlogPage({
    searchParams,
}: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
    const resolvedSearchParams = await searchParams
    const query = typeof resolvedSearchParams.q === "string" ? resolvedSearchParams.q : undefined
    const categoryName = typeof resolvedSearchParams.category === "string" ? resolvedSearchParams.category : undefined

    const [posts, categories] = await Promise.all([
        getPublishedPosts(query, categoryName),
        getCategories(),
    ])

    return (
        <div className="py-8 space-y-8">
            <div className="text-center space-y-2">
                <h1 className="text-3xl sm:text-4xl font-heading font-medium tracking-[-0.02em] text-foreground">
                    Explore All Articles
                </h1>
                <p className="text-sm text-muted-foreground">
                    Browse published articles by topic or keyword
                </p>
            </div>

            <Suspense
                fallback={
                    <div className="w-full max-w-2xl mx-auto mb-10 space-y-4">
                        <Skeleton className="h-11 w-full rounded-lg" />
                        <div className="flex flex-wrap gap-2 justify-center">
                            <Skeleton className="h-8 w-16 rounded-lg" />
                            <Skeleton className="h-8 w-20 rounded-lg" />
                            <Skeleton className="h-8 w-24 rounded-lg" />
                        </div>
                    </div>
                }
            >
                <BlogSearch categories={categories} />
            </Suspense>

            {posts.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {posts.map((post, index) => (
                        <div key={post.id} className="h-full">
                            <PostCard post={post} priority={index < 2} />
                        </div>
                    ))}
                </div>
            ) : (
                <div className="text-center py-16 border border-border rounded-xl bg-card text-muted-foreground">
                    <p className="text-sm">No published articles found yet.</p>
                </div>
            )}
        </div>
    )
}
