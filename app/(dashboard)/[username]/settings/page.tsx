// app/(dashboard)/admin/settings/page.tsx
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { redirect } from "next/navigation"
import { SettingsForm } from "@/components/admin/SettingsForm"
import { PasswordForm } from "@/components/admin/PasswordForm"
import { CleanupButton } from "@/components/admin/CleanupButton"
import { db } from "@/lib/db"
import { Card } from "@/components/ui/card"

export const metadata = {
    title: "Settings",
}

export default async function SettingsPage() {
    const session = await getServerSession(authOptions)

    if (!session) {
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
            role: true,
        },
    })

    if (!user) {
        redirect("/login")
    }

    const isAdmin = user.role === "ADMIN"

    return (
        <Card className="w-full max-w-xl mx-auto mt-6 mb-12 p-6 sm:p-8 shadow-none">
            <div className="mb-8 border-b border-border pb-6">
                <h1 className="font-heading text-2xl sm:text-3xl font-medium text-foreground tracking-tight mb-1">
                    Settings
                </h1>
                <p className="text-sm text-muted-foreground">
                    {isAdmin
                        ? "Manage your account profile, password, and storage."
                        : "Manage your account profile and password."}
                </p>
            </div>

            <div className="space-y-8">
                <section>
                    <h2 className="text-base font-medium text-foreground mb-4">Profile</h2>
                    <SettingsForm user={{
                        id: user.id,
                        name: user.name || "",
                        image: user.image || "",
                        username: user.username || "",
                        email: user.email || ""
                    }} />
                </section>

                <hr className="border-border" />

                <section>
                    <h2 className="text-base font-medium text-foreground mb-4">Change Password</h2>
                    <PasswordForm userId={user.id} />
                </section>

                {isAdmin && (
                    <>
                        <hr className="border-border" />

                        <section>
                            <h2 className="text-base font-medium text-foreground mb-4">Database & Storage</h2>
                            <CleanupButton />
                        </section>
                    </>
                )}
            </div>
        </Card>
    )
}
