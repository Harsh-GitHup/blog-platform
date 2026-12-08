// app/page.tsx
import { getPublishedPosts } from "@/lib/actions/post.actions"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import PostCard from "@/components/PostCard"
import ExploreAllCard from "@/components/ExploreAllCard"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { ArrowRight, FileText } from "lucide-react"

export const revalidate = 3600

export const metadata = {
    title: "Home | Blogify",
}

export default async function Home() {
    const session = await getServerSession(authOptions)
    const posts = await getPublishedPosts()

    return (
        <div className="flex flex-col gap-12 pb-12">
            {/* Editorial Hero */}
            <section className="pt-8 pb-12 md:pt-14 md:pb-16 border-b border-border">
                <div className="max-w-3xl space-y-6">
                    <h1 className="text-4xl sm:text-5xl md:text-6xl font-heading font-medium leading-[1.06] tracking-[-0.02em] text-foreground">
                        Thoughtful writing on technology and design
                    </h1>
                    <p className="text-lg text-muted-foreground max-w-2xl leading-relaxed">
                        Essays, engineering notes, and practical guides from independent developers and designers.
                    </p>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-2">
                        <Button size="lg" asChild className="w-full sm:w-auto gap-2 group">
                            <Link href="/blog">
                                Start Reading
                                <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" strokeWidth={1.75} />
                            </Link>
                        </Button>
                        {session ? (
                            <Button size="lg" variant="outline" asChild className="w-full sm:w-auto">
                                <Link href={session.user.username ? `/${session.user.username}/posts/new` : "/onboarding"}>
                                    Write a Post
                                </Link>
                            </Button>
                        ) : (
                            <Button size="lg" variant="outline" asChild className="w-full sm:w-auto">
                                <Link href="/register">
                                    Join the Community
                                </Link>
                            </Button>
                        )}
                    </div>
                </div>
            </section>

            {/* Latest Articles */}
            <section className="space-y-8">
                <div className="flex items-center gap-4">
                    <h2 className="text-2xl md:text-3xl font-heading font-medium tracking-tight text-foreground">
                        Latest Articles
                    </h2>
                    <div className="h-px bg-border flex-1" aria-hidden="true" />
                </div>

                {posts.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {posts.slice(0, 5).map((post, index) => (
                            <div key={post.id} className="h-full">
                                <PostCard post={post} priority={index === 0} />
                            </div>
                        ))}
                        <ExploreAllCard />
                    </div>
                ) : (
                    <div className="text-center py-16 px-6 bg-card rounded-xl border border-border">
                        <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-muted mb-4 text-muted-foreground">
                            <FileText className="w-5 h-5" strokeWidth={1.5} />
                        </div>
                        <h3 className="text-lg font-medium mb-2 text-foreground">No Articles Yet</h3>
                        <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                            New essays and technical guides will appear here once published.
                        </p>
                    </div>
                )}
            </section>
        </div>
    )
}
