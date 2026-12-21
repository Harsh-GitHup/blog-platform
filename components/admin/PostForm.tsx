"use client"

import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useRouter } from "next/navigation"
import dynamic from "next/dynamic"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { CalendarClock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { updatePost, createPost } from "@/lib/actions/post.actions"
import {
    formatDate,
    parseFuturePublishTimestamp,
    toDateTimeLocalValue,
} from "@/lib/utils"
import toast from "react-hot-toast"
import FallbackImage from "@/components/FallbackImage"
import Editor from "@/components/Editor"

const UploadDropzone = dynamic(
    () => import("@/lib/uploadthing").then((mod) => mod.UploadDropzone),
    { ssr: false }
)

const postSchema = z.object({
    title: z.string().min(3, "Title must be at least 3 characters."),
    slug: z.string().min(3, "Slug must be at least 3 characters."),
    excerpt: z.string().optional(),
    content: z.string().min(10, "Content must be at least 10 characters."),
    image: z.string().optional(),
})

type PostFormValues = z.infer<typeof postSchema>
type PostSubmitAction = "PUBLISHED" | "DRAFT" | "SCHEDULED"

interface PostFormInitialData {
    id: string
    title: string
    slug: string
    excerpt?: string | null
    content: string
    image?: string | null
    status?: "DRAFT" | "SCHEDULED" | "PUBLISHED"
    scheduledPublishAt?: Date | string | null
}

export function PostForm({
    userId,
    username,
    initialData,
}: {
    userId: string
    username: string
    initialData?: PostFormInitialData
}) {
    const router = useRouter()
    const [isLoading, setIsLoading] = useState(false)
    const [submitAction, setSubmitAction] = useState<PostSubmitAction>(
        initialData?.status === "SCHEDULED" ? "SCHEDULED" : "PUBLISHED"
    )
    const submitActionRef = useRef<PostSubmitAction>(
        initialData?.status === "SCHEDULED" ? "SCHEDULED" : "PUBLISHED"
    )
    const [scheduledAt, setScheduledAt] = useState<string>(() =>
        toDateTimeLocalValue(initialData?.scheduledPublishAt)
    )
    const [showCancelModal, setShowCancelModal] = useState(false)

    useEffect(() => {
        if (!showCancelModal) return
        const prevOverflow = document.body.style.overflow
        document.body.style.overflow = "hidden"
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setShowCancelModal(false)
            }
        }
        window.addEventListener("keydown", handleKeyDown)
        return () => {
            document.body.style.overflow = prevOverflow
            window.removeEventListener("keydown", handleKeyDown)
        }
    }, [showCancelModal])

    useEffect(() => {
        if (!showCancelModal || isLoading) return
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setShowCancelModal(false)
            }
        }
        window.addEventListener("keydown", handleKeyDown)
        return () => window.removeEventListener("keydown", handleKeyDown)
    }, [showCancelModal, isLoading])

    function selectSubmitAction(action: PostSubmitAction) {
        submitActionRef.current = action
        setSubmitAction(action)
    }

    const form = useForm<PostFormValues>({
        resolver: zodResolver(postSchema),
        defaultValues: {
            title: initialData?.title || "",
            slug: initialData?.slug || "",
            excerpt: initialData?.excerpt || "",
            content: initialData?.content || "",
            image: initialData?.image || "",
        },
    })

    const imageUrl = form.watch("image")

    // Auto-generate slug from title (only if not editing)
    const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const title = e.target.value
        form.setValue("title", title)
        if (!initialData) {
            form.setValue("slug", title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, ''))
        }
    }

    async function onSubmit(data: PostFormValues) {
        const activeAction = submitActionRef.current
        let scheduledPublishAtPayload: string | null = null
        if (activeAction === "SCHEDULED") {
            const parsed = parseFuturePublishTimestamp(scheduledAt)
            if (!parsed.valid) {
                toast.error(parsed.error)
                return
            }
            scheduledPublishAtPayload = parsed.date.toISOString()
        }

        setIsLoading(true)
        try {
            let res
            if (initialData) {
                res = await updatePost(initialData.id, {
                    ...data,
                    status: activeAction,
                    scheduledPublishAt: scheduledPublishAtPayload,
                })
            } else {
                res = await createPost({
                    ...data,
                    authorId: userId,
                    tagIds: [],
                    status: activeAction,
                    scheduledPublishAt: scheduledPublishAtPayload,
                })
            }

            if (res.success) {
                const successMessage =
                    activeAction === "SCHEDULED"
                        ? "Post scheduled successfully!"
                        : activeAction === "DRAFT"
                          ? "Draft saved successfully!"
                          : initialData
                            ? "Post updated successfully!"
                            : "Post published successfully!"
                toast.success(successMessage)
                router.push(`/${username}/posts`)
                router.refresh()
            } else {
                toast.error(res.error || "Failed to save post")
            }
        } catch (error) {
            toast.error("Something went wrong.")
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {/* Main Content Area */}
                <div className="md:col-span-2 space-y-6">
                    <div className="space-y-2">
                        <Label htmlFor="title">Post Title</Label>
                        <Input
                            id="title"
                            placeholder="Article title"
                            {...form.register("title", {
                                onChange: handleTitleChange
                            })}
                            className="h-12 text-base"
                        />
                        {form.formState.errors.title && (
                            <p className="text-xs text-destructive">{form.formState.errors.title.message}</p>
                        )}
                    </div>

                    <div className="space-y-2">
                        <Label>Content</Label>
                        <Editor 
                            initialContent={initialData?.content || ""}
                            onChange={(content) => form.setValue("content", content)}
                        />
                        {form.formState.errors.content && (
                            <p className="text-xs text-destructive">{form.formState.errors.content.message}</p>
                        )}
                    </div>
                </div>

                {/* Sidebar Area */}
                <div className="space-y-6">
                    <div className="space-y-2">
                        <Label htmlFor="slug">URL Slug</Label>
                        <Input
                            id="slug"
                            placeholder="url-friendly-slug"
                            {...form.register("slug")}
                        />
                        {form.formState.errors.slug && (
                            <p className="text-xs text-destructive">{form.formState.errors.slug.message}</p>
                        )}
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="excerpt">Excerpt</Label>
                        <Textarea
                            id="excerpt"
                            placeholder="A brief summary of the post..."
                            className="resize-none h-24"
                            {...form.register("excerpt")}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label>Cover Image</Label>
                        <div className="flex flex-col gap-4">
                            {imageUrl ? (
                                <div className="space-y-3">
                                    <div className="relative aspect-video rounded-xl overflow-hidden border">
                                        <FallbackImage
                                            src={imageUrl}
                                            alt="Cover"
                                            fill
                                            sizes="(max-width: 768px) 100vw, 800px"
                                            className="object-cover"
                                            fallback={
                                                <div className="w-full h-full editorial-placeholder flex items-center justify-center text-sm text-muted-foreground">
                                                    Image preview unavailable
                                                </div>
                                            }
                                        />
                                    </div>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => form.setValue("image", "")}
                                        className="text-destructive hover:text-destructive"
                                    >
                                        Remove Image
                                    </Button>
                                </div>
                            ) : (
                                <div className="rounded-xl border border-dashed border-border/80 bg-muted/20 overflow-hidden transition-colors hover:border-primary/40">
                                    <UploadDropzone
                                        endpoint="imageUploader"
                                        className="border-0 py-6 ut-label:text-foreground ut-allowed-content:text-muted-foreground ut-upload-icon:text-muted-foreground ut-button:rounded-full ut-button:px-5 ut-button:font-medium ut-button:bg-primary ut-button:text-primary-foreground ut-button:ut-readying:bg-primary/50"
                                        onClientUploadComplete={(res) => {
                                            if (res?.[0]) {
                                                form.setValue("image", res[0].ufsUrl)
                                                toast.success("Cover image uploaded")
                                            }
                                        }}
                                        onUploadError={(error: Error) => {
                                            toast.error(`Upload failed: ${error.message}`)
                                        }}
                                    />
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="space-y-3 rounded-xl border bg-muted/20 p-4">
                        <div className="flex items-center justify-between gap-2">
                            <Label htmlFor="scheduledPublishAt" className="flex items-center gap-1.5">
                                <CalendarClock className="w-4 h-4 text-sky-500" />
                                Schedule Publish
                            </Label>
                            {scheduledAt && (
                                <button
                                    type="button"
                                    onClick={() => setScheduledAt("")}
                                    className="text-xs text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
                                >
                                    Clear
                                </button>
                            )}
                        </div>
                        <Input
                            id="scheduledPublishAt"
                            type="datetime-local"
                            value={scheduledAt}
                            onChange={(e) => setScheduledAt(e.target.value)}
                        />
                        <p className="text-xs text-muted-foreground">
                            {initialData?.status === "SCHEDULED" && initialData.scheduledPublishAt
                                ? `Currently scheduled for ${formatDate(initialData.scheduledPublishAt)}.`
                                : "Optional future date/time. Scheduled posts stay hidden until published."}
                        </p>
                    </div>
                </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap sm:items-center sm:justify-end gap-3 pt-6 pb-2 border-t border-border/60">
                <Button 
                    type="button" 
                    variant="ghost" 
                    size="lg" 
                    disabled={isLoading} 
                    onClick={() => setShowCancelModal(true)} 
                    className="w-full sm:w-auto rounded-full"
                >
                    Cancel
                </Button>
                <Button 
                    type="submit" 
                    variant="outline" 
                    size="lg" 
                    disabled={isLoading} 
                    onClick={() => selectSubmitAction("DRAFT")}
                    className="w-full sm:w-auto rounded-full"
                >
                    {isLoading && submitAction === "DRAFT" ? "Saving..." : "Save as Draft"}
                </Button>
                <Button 
                    type="submit" 
                    variant="secondary" 
                    size="lg" 
                    disabled={isLoading || !scheduledAt} 
                    onClick={() => selectSubmitAction("SCHEDULED")}
                    className="w-full sm:w-auto rounded-full"
                >
                    {isLoading && submitAction === "SCHEDULED"
                        ? "Scheduling..."
                        : initialData?.status === "SCHEDULED"
                          ? "Update Schedule"
                          : "Schedule Post"}
                </Button>
                <Button 
                    type="submit" 
                    size="lg" 
                    disabled={isLoading} 
                    onClick={() => selectSubmitAction("PUBLISHED")}
                    className="w-full sm:w-auto rounded-full"
                >
                    {isLoading && submitAction === "PUBLISHED" ? "Publishing..." : (initialData ? "Publish Changes" : "Publish Post")}
                </Button>
            </div>

            {showCancelModal &&
                typeof document !== "undefined" &&
                createPortal(
                    <div
                        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-background/60 backdrop-blur-md"
                        onClick={() => setShowCancelModal(false)}
                    >
                        <div
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="cancel-modal-title"
                            onClick={(event) => event.stopPropagation()}
                            className="liquid-glass-reading rounded-[28px] max-w-md w-full p-6 sm:p-7 space-y-6 border border-border/60 shadow-2xl"
                        >
                            <div className="space-y-2 text-center">
                                <h3 id="cancel-modal-title" className="font-heading text-xl font-medium tracking-[-0.01em] text-foreground">
                                    Unsaved Changes
                                </h3>
                                <p className="text-muted-foreground text-sm leading-relaxed">
                                    Save your progress as a draft before leaving?
                                </p>
                            </div>
                            <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setShowCancelModal(false)}
                                    className="flex-1 rounded-full"
                                >
                                    Continue Editing
                                </Button>
                                <Button
                                    type="button"
                                    variant="destructive"
                                    onClick={() => router.push(`/${username}/posts`)}
                                    className="flex-1 rounded-full"
                                >
                                    Discard
                                </Button>
                                <Button
                                    type="button"
                                    variant="default"
                                    onClick={() => {
                                        setShowCancelModal(false);
                                        selectSubmitAction("DRAFT");
                                        form.handleSubmit(
                                            onSubmit,
                                            () => toast.error("Please enter a valid title, slug, and content before saving.")
                                        )();
                                    }}
                                    className="flex-1 rounded-full"
                                >
                                    Save as Draft
                                </Button>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}
        </form>
    )
}
