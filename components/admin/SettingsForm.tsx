"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { updateProfile } from "@/lib/actions/user.actions"
import toast from "react-hot-toast"
import dynamic from "next/dynamic"
const UploadDropzone = dynamic(
    () => import("@/lib/uploadthing").then((mod) => mod.UploadDropzone),
    { ssr: false }
)
import FallbackImage from "@/components/FallbackImage"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

const profileSchema = z.object({
    name: z.string().min(2, "Name must be at least 2 characters.").max(100, "Name must be at most 100 characters."),
    username: z.string().min(5, "Username must be at least 5 characters").max(30, "Username must be at most 30 characters").regex(/^[a-zA-Z0-9_]+$/, "Only letters, numbers, and underscores allowed"),
    email: z.string().email("Invalid email address"),
    image: z.string().optional(),
})

type ProfileFormValues = z.infer<typeof profileSchema>

export function SettingsForm({ user }: { user: { id: string; name: string; image: string; username: string; email: string } }) {
    const router = useRouter()
    const { update } = useSession()
    const [isLoading, setIsLoading] = useState(false)

    const form = useForm<ProfileFormValues>({
        resolver: zodResolver(profileSchema),
        defaultValues: {
            name: user.name,
            username: user.username,
            email: user.email,
            image: user.image,
        },
    })

    const imageUrl = form.watch("image")

    async function onSubmit(data: ProfileFormValues) {
        setIsLoading(true)
        try {
            const res = await updateProfile(user.id, data)
            if (res.success) {
                await update()
                toast.success("Profile updated successfully")
                if (!user.username && data.username) {
                    router.replace(`/${data.username.toLowerCase()}`)
                } else if (data.username && data.username.toLowerCase() !== user.username.toLowerCase()) {
                    router.replace(`/${data.username.toLowerCase()}/settings`)
                } else {
                    router.refresh()
                }
            } else {
                toast.error(res.error || "Failed to update profile")
            }
        } catch (error) {
            toast.error("Something went wrong.")
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
            <div>
                <Label htmlFor="image">Profile Picture</Label>
                <div className="flex flex-col gap-4 mt-1.5">
                    {imageUrl && (
                        <div className="flex items-center gap-4">
                            <div className="relative w-24 h-24 rounded-full overflow-hidden border border-border">
                                <FallbackImage
                                    src={imageUrl}
                                    alt="Profile"
                                    fill
                                    sizes="96px"
                                    className="object-cover"
                                    fallback={
                                        <div className="w-full h-full bg-muted flex items-center justify-center text-xs text-muted-foreground">
                                            No photo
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
                    )}
                    <div className="rounded-xl border border-dashed border-border/80 bg-muted/20 overflow-hidden transition-colors hover:border-primary/40">
                        <UploadDropzone
                            endpoint="imageUploader"
                            className="border-0 py-6 ut-label:text-foreground ut-allowed-content:text-muted-foreground ut-upload-icon:text-muted-foreground ut-button:rounded-full ut-button:px-5 ut-button:font-medium ut-button:bg-primary ut-button:text-primary-foreground ut-button:ut-readying:bg-primary/50"
                            onClientUploadComplete={(res) => {
                                if (res?.[0]) {
                                    form.setValue("image", res[0].ufsUrl)
                                    toast.success("Image uploaded")
                                }
                            }}
                            onUploadError={(error: Error) => {
                                toast.error(`Upload failed: ${error.message}`)
                            }}
                        />
                    </div>
                </div>
            </div>

            <div>
                <Label htmlFor="username">Username</Label>
                <Input
                    id="username"
                    autoComplete="username"
                    {...form.register("username")}
                    placeholder="Enter your username"
                />
                {form.formState.errors.username && (
                    <p className="text-xs text-destructive mt-1.5">{form.formState.errors.username.message}</p>
                )}
            </div>

            <div>
                <Label htmlFor="name">Display Name</Label>
                <Input
                    id="name"
                    autoComplete="name"
                    {...form.register("name")}
                    placeholder="Enter your name"
                />
                {form.formState.errors.name && (
                    <p className="text-xs text-destructive mt-1.5">{form.formState.errors.name.message}</p>
                )}
            </div>

            <div>
                <Label htmlFor="email">Email Address</Label>
                <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    {...form.register("email")}
                    placeholder="Enter your email"
                />
                {form.formState.errors.email && (
                    <p className="text-xs text-destructive mt-1.5">{form.formState.errors.email.message}</p>
                )}
            </div>

            <div className="pt-2">
                <Button 
                    type="submit" 
                    disabled={isLoading} 
                    className="w-full sm:w-auto px-6"
                >
                    {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Save Changes
                </Button>
            </div>
        </form>
    )
}
