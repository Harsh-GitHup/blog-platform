// app/(dashboard)/admin/posts/new/page.tsx
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { redirect } from "next/navigation"
import { PostForm } from "@/components/admin/PostForm"
import { ArrowLeft } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"

export const metadata = {
    title: "New Post",
}

export default async function NewPostPage({ params }: { params: Promise<{ username: string }> }) {
    const session = await getServerSession(authOptions)
    const { username } = await params

    if (!session) {
        redirect("/login")
    }

    return (
        <div className="max-w-5xl mx-auto space-y-8 py-4">
            <div className="flex items-center gap-3 border-b border-border pb-6">
                <Button variant="ghost" size="icon" asChild>
                    <Link href={`/${username}/posts`} aria-label="Back to all posts">
                        <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
                    </Link>
                </Button>
                <div>
                    <h1 className="text-3xl font-heading font-medium tracking-tight text-foreground">Create New Post</h1>
                    <p className="text-muted-foreground mt-1 text-sm">Draft, schedule, or publish a new article.</p>
                </div>
            </div>

            <div className="bg-card border border-border rounded-xl p-6 md:p-8">
                <PostForm userId={session.user.id} username={username} />
            </div>
        </div>
    )
}
