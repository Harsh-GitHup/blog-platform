import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { redirect } from "next/navigation"

export default async function DashboardLayout({
    children,
    params,
}: {
    children: React.ReactNode
    params: Promise<{ username: string }>
}) {
    const session = await getServerSession(authOptions)
    const { username } = await params

    // Check if user is logged in
    if (!session) {
        redirect("/login")
    }

    // OAuth users start with username = null until they complete onboarding
    const userUsername = session.user.username
    if (!userUsername) {
        redirect("/onboarding")
    }

    // Smart redirect: If the URL username doesn't match the logged-in user's username, redirect them!
    // This perfectly handles old /admin bookmarks or callbacks.
    if (username !== userUsername) {
        redirect(`/${userUsername}`)
    }

    return <>{children}</>
}
