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
    const [leadPost, ...otherPosts] = posts

    return (
        <div className="flex flex-col gap-12 pb-12">
            {/* Editorial Liquid Hero */}
            <section className="liquid-glass-reading rounded-[32px] p-7 sm:p-10 md:p-14">
                <div className="max-w-3xl space-y-6">
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/15">
                        Independent Writing &amp; Engineering Notes
                    </span>
                    <h1 className="text-4xl sm:text-5xl md:text-6xl font-heading font-medium leading-[1.06] tracking-[-0.02em] text-foreground">
                        Thoughtful writing on technology and design
                    </h1>
                    <p className="text-lg text-muted-foreground max-w-2xl leading-relaxed">
                        Essays, engineering notes, and practical guides from independent developers and designers.
                    </p>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-2">
                        <Button size="lg" asChild className="w-full sm:w-auto gap-2 rounded-full px-6 shadow-sm group">
                            <Link href="/blog">
                                Start Reading
                                <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" strokeWidth={1.75} />
                            </Link>
                        </Button>
                        {session ? (
                            <Button size="lg" variant="outline" asChild className="w-full sm:w-auto rounded-full px-6">
                                <Link href={session.user.username ? `/${session.user.username}/posts/new` : "/onboarding"}>
                                    Write a Post
                                </Link>
                            </Button>
                        ) : (
                            <Button size="lg" variant="outline" asChild className="w-full sm:w-auto rounded-full px-6">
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
                    <div className="h-px bg-border/70 flex-1" aria-hidden="true" />
                </div>

                {leadPost ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        <div className="sm:col-span-2 lg:col-span-3">
                            <PostCard post={leadPost} priority featured />
                        </div>
                        {otherPosts.slice(0, 4).map((post) => (
                            <div key={post.id} className="h-full">
                                <PostCard post={post} />
                            </div>
                        ))}
                        <ExploreAllCard />
                    </div>
                ) : (
                    <div className="text-center py-16 px-6 liquid-glass-reading rounded-[28px]">
                        <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-muted mb-4 text-muted-foreground">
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
