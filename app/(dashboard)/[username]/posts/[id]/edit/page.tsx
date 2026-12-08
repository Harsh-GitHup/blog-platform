// app/(dashboard)/admin/posts/[id]/edit/page.tsx
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { redirect, notFound } from "next/navigation"
import { PostForm } from "@/components/admin/PostForm"
import { ArrowLeft } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { db } from "@/lib/db"
import { isValidObjectId } from "@/lib/utils"

interface EditPostPageProps {
    params: Promise<{ id: string, username: string }>
}

export const metadata = {
    title: "Edit Post",
}

export default async function EditPostPage({ params }: EditPostPageProps) {
    const session = await getServerSession(authOptions)
    
    if (!session) {
        redirect("/login")
    }

    const { id, username } = await params

    if (!isValidObjectId(id)) {
        notFound()
    }
    
    const post = await db.post.findUnique({
        where: { id }
    })

    if (!post || post.authorId !== session.user.id) {
        notFound()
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
                    <h1 className="text-3xl font-heading font-medium tracking-tight text-foreground">Edit Post</h1>
                    <p className="text-muted-foreground mt-1 text-sm">Update article content, status, or publish schedule.</p>
                </div>
            </div>

            <div className="bg-card rounded-xl border border-border p-6 md:p-8">
                <PostForm userId={session.user.id} username={username} initialData={post} />
            </div>
        </div>
    )
}
