"use client"

import { useEffect, useState, Suspense } from "react"
import { toast } from "react-hot-toast"
import { resetPassword } from "@/lib/actions/user.actions"
import { useSearchParams } from "next/navigation"
import { Loader2, Eye, EyeOff } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card } from "@/components/ui/card"

function ResetPasswordInner() {
    const searchParams = useSearchParams()
    const token = searchParams.get("token")

    const [password, setPassword] = useState("")
    const [confirmPassword, setConfirmPassword] = useState("")
    const [showPassword, setShowPassword] = useState(false)
    const [isLoading, setIsLoading] = useState(false)
    const [isSuccess, setIsSuccess] = useState(false)
    const [isHydrated, setIsHydrated] = useState(false)

    useEffect(() => {
        setIsHydrated(true)
    }, [])

    if (!token) {
        return (
            <Card className="w-full max-w-md mx-auto mt-6 sm:mt-10 p-6 sm:p-8 shadow-none text-center">
                <h1 className="font-heading text-2xl sm:text-3xl font-medium tracking-tight text-destructive mb-2">
                    Invalid link
                </h1>
                <p className="text-sm text-muted-foreground mb-6">
                    The password reset link is missing or invalid.
                </p>
                <Button variant="outline" asChild className="w-full">
                    <Link href="/forgot-password">Request new link</Link>
                </Button>
            </Card>
        )
    }

    async function onSubmit(e: React.FormEvent) {
        e.preventDefault()

        if (password !== confirmPassword) {
            return toast.error("Passwords do not match")
        }

        if (password.length < 8 || password.length > 72) {
            return toast.error("Password must be between 8 and 72 characters")
        }

        setIsLoading(true)
        try {
            const res = await resetPassword(token as string, password)
            if (res.success) {
                setIsSuccess(true)
                toast.success("Password reset successfully")
            } else {
                toast.error(res.error || "Failed to reset password")
            }
        } catch (error) {
            toast.error("Something went wrong")
        } finally {
            setIsLoading(false)
        }
    }

    if (isSuccess) {
        return (
            <Card className="w-full max-w-md mx-auto mt-6 sm:mt-10 p-6 sm:p-8 shadow-none text-center">
                <div className="mb-6">
                    <h1 className="font-heading text-2xl sm:text-3xl font-medium tracking-tight text-emerald-600 dark:text-emerald-400 mb-2">
                        Password reset
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Your password has been updated.
                    </p>
                </div>
                <Button asChild className="w-full">
                    <Link href="/login">Go to Login</Link>
                </Button>
            </Card>
        )
    }

    return (
        <Card className="w-full max-w-md mx-auto mt-6 sm:mt-10 p-6 sm:p-8 shadow-none">
            <div className="text-center mb-6">
                <h1 className="font-heading text-2xl sm:text-3xl font-medium text-foreground tracking-tight mb-1">
                    Reset password
                </h1>
                <p className="text-sm text-muted-foreground">
                    Enter your new password below.
                </p>
            </div>

            <form onSubmit={onSubmit} className="space-y-4">
                <div>
                    <Label htmlFor="password">New Password</Label>
                    <div className="relative">
                        <Input
                            id="password"
                            type={showPassword ? "text" : "password"}
                            autoComplete="new-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            disabled={!isHydrated || isLoading}
                            className="pr-10"
                        />
                        <button
                            type="button"
                            aria-label={showPassword ? "Hide password" : "Show password"}
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                        >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                    </div>
                </div>

                <div>
                    <Label htmlFor="confirmPassword">Confirm Password</Label>
                    <Input
                        id="confirmPassword"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                        disabled={!isHydrated || isLoading}
                    />
                </div>

                <div className="pt-2">
                    <Button
                        type="submit"
                        className="w-full"
                        disabled={!isHydrated || isLoading}
                    >
                        {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Update Password
                    </Button>
                </div>
            </form>
        </Card>
    )
}

export function ResetPasswordForm() {
    return (
        <Suspense fallback={<div className="flex justify-center p-8"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>}>
            <ResetPasswordInner />
        </Suspense>
    )
}
