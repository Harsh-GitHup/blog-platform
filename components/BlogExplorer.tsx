"use client"

import { Suspense, useCallback, useEffect, useState } from "react"
import BlogSearch, { type SearchCategory } from "@/components/BlogSearch"
import PostCard, { type PostWithRelations } from "@/components/PostCard"
import { Skeleton } from "@/components/ui/skeleton"

interface BlogExplorerProps {
    initialPosts: PostWithRelations[]
    categories: SearchCategory[]
}

export default function BlogExplorer({ initialPosts, categories }: BlogExplorerProps) {
    const [posts, setPosts] = useState<PostWithRelations[]>(initialPosts)
    const [isLoading, setIsLoading] = useState(false)

    useEffect(() => {
        setPosts(initialPosts)
    }, [initialPosts])

    const handleResults = useCallback((nextPosts: PostWithRelations[]) => {
        setPosts(nextPosts)
    }, [])

    return (
        <>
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
                <BlogSearch
                    categories={categories}
                    onResults={handleResults}
                    onLoadingChange={setIsLoading}
                />
            </Suspense>

            <div aria-busy={isLoading} className={isLoading ? "opacity-70 transition-opacity" : undefined}>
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
        </>
    )
}
