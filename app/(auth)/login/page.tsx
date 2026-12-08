import type { Metadata } from "next"
import { LoginForm } from "@/components/auth/LoginForm"

export const metadata: Metadata = {
    title: "Sign In",
    description: "Sign in to your Blogify account to manage posts and saved articles.",
}

export default function LoginPage() {
    return <LoginForm />
}
