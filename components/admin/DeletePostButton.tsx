"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Trash2 } from "lucide-react"
import { deletePost } from "@/lib/actions/post.actions"
import toast from "react-hot-toast"
import { ConfirmModal } from "@/components/ui/confirm-modal"

export function DeletePostButton({ id, postTitle }: { id: string; postTitle?: string }) {
    const [isLoading, setIsLoading] = useState(false)
    const [isModalOpen, setIsModalOpen] = useState(false)

    const handleDelete = async () => {
        setIsLoading(true)
        const res = await deletePost(id)
        if (res.success) {
            toast.success("Post deleted successfully")
            setIsModalOpen(false)
        } else {
            toast.error(res.error || "Failed to delete post")
            setIsLoading(false)
        }
    }

    return (
        <>
            <Button 
                variant="ghost" 
                size="icon-sm" 
                onClick={() => setIsModalOpen(true)} 
                disabled={isLoading}
                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                aria-label={postTitle ? `Delete ${postTitle}` : "Delete post"}
            >
                <Trash2 className="w-4 h-4" strokeWidth={1.75} />
            </Button>

            <ConfirmModal 
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onConfirm={handleDelete}
                title="Delete Post"
                description="Are you sure you want to delete this post? This action cannot be undone."
                confirmText="Delete"
                isLoading={isLoading}
            />
        </>
    )
}
