import { getPublishedPosts, getCategories } from "@/lib/actions/post.actions"
import BlogExplorer from "@/components/BlogExplorer"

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

            <BlogExplorer initialPosts={posts} categories={categories} />
        </div>
    )
}
