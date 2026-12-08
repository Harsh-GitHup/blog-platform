import type { Metadata } from "next"
import { getServerSession } from "next-auth"
import { redirect } from "next/navigation"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { Card } from "@/components/ui/card"
import { SettingsForm } from "@/components/admin/SettingsForm"

export const metadata: Metadata = {
    title: "Complete Profile",
    description: "Choose a username to finish setting up your Blogify account.",
}

export default async function OnboardingPage() {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
        redirect("/login")
    }

    const user = await db.user.findUnique({
        where: { id: session.user.id },
        select: {
            id: true,
            name: true,
            image: true,
            username: true,
            email: true,
        },
    })

    if (!user) {
        redirect("/login")
    }

    if (user.username) {
        redirect(`/${user.username}`)
    }

    return (
        <Card className="w-full max-w-xl mx-auto mt-6 mb-12 p-6 sm:p-8 shadow-none">
            <div className="mb-8 border-b border-border pb-6">
                <h1 className="font-heading text-2xl sm:text-3xl font-medium text-foreground tracking-tight mb-1">
                    Complete Your Profile
                </h1>
                <p className="text-sm text-muted-foreground">
                    Choose a username to access your studio dashboard and publish posts.
                </p>
            </div>

            <SettingsForm
                user={{
                    id: user.id,
                    name: user.name || "",
                    image: user.image || "",
                    username: "",
                    email: user.email || "",
                }}
            />
        </Card>
    )
}
