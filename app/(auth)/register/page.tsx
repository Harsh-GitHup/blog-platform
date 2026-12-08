import type { Metadata } from "next"
import { RegisterForm } from "@/components/auth/RegisterForm"

export const metadata: Metadata = {
    title: "Create Account",
    description: "Create a Blogify account to publish essays and save reading lists.",
}

export default function RegisterPage() {
    return <RegisterForm />
}
