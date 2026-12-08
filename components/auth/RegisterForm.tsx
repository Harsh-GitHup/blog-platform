"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import * as z from "zod"
import { toast } from "react-hot-toast"
import { registerUser } from "@/lib/actions/user.actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card } from "@/components/ui/card"
import { Eye, EyeOff } from "lucide-react"

const registerSchema = z.object({
    name: z.string().min(5, "Name must be at least 5 characters"),
    email: z.string().email("Invalid email address"),
    password: z
        .string()
        .min(8, "Password must be at least 8 characters")
        .max(72, "Password must be at most 72 characters"),
    username: z
        .string()
        .min(5, "Username must be at least 5 characters")
        .regex(/^[a-zA-Z0-9_]+$/, "Only letters, numbers, and underscores allowed"),
})

type RegisterValues = z.infer<typeof registerSchema>

export function RegisterForm() {
    const router = useRouter()
    const [isLoading, setIsLoading] = useState(false)
    const [showPassword, setShowPassword] = useState(false)
    const [passwordStrength, setPasswordStrength] = useState(0)
    const [isHydrated, setIsHydrated] = useState(false)

    useEffect(() => {
        setIsHydrated(true)
    }, [])

    const {
        register,
        handleSubmit,
        control,
        formState: { errors },
    } = useForm<RegisterValues>({
        resolver: zodResolver(registerSchema),
    })

    const watchPassword = useWatch({ control, name: "password", defaultValue: "" })

    useEffect(() => {
        let score = 0
        if (watchPassword.length >= 8) score += 1
        if (/[A-Z]/.test(watchPassword)) score += 1
        if (/[0-9]/.test(watchPassword)) score += 1
        if (/[^A-Za-z0-9]/.test(watchPassword)) score += 1
        setPasswordStrength(score)
    }, [watchPassword])

    const getStrengthColor = () => {
        if (passwordStrength === 0) return "bg-border"
        if (passwordStrength === 1) return "bg-red-500"
        if (passwordStrength === 2) return "bg-orange-500"
        if (passwordStrength === 3) return "bg-yellow-500"
        return "bg-green-500"
    }

    const onSubmit = async (data: RegisterValues) => {
        setIsLoading(true)
        try {
            const result = await registerUser(data)
            if (result.success) {
                toast.success("Account created! Please login.")
                router.push("/login")
            } else {
                toast.error(result.error || "Registration failed")
            }
        } catch (error) {
            toast.error("Something went wrong")
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <Card className="w-full max-w-md mx-auto mt-6 sm:mt-10 p-6 sm:p-8 shadow-none">
            <div className="text-center mb-6">
                <h1 className="font-heading text-2xl sm:text-3xl font-medium text-foreground tracking-tight mb-1">
                    Create an account
                </h1>
                <p className="text-sm text-muted-foreground">Publish essays and save reading lists</p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div>
                    <Label htmlFor="name">Full Name</Label>
                    <Input
                        id="name"
                        autoComplete="name"
                        {...register("name")}
                        placeholder="John Doe"
                    />
                    {errors.name && <p className="text-destructive text-xs mt-1">{errors.name.message}</p>}
                </div>

                <div>
                    <Label htmlFor="email">Email Address</Label>
                    <Input
                        id="email"
                        {...register("email")}
                        type="email"
                        autoComplete="email"
                        placeholder="name@example.com"
                    />
                    {errors.email && <p className="text-destructive text-xs mt-1">{errors.email.message}</p>}
                </div>

                <div>
                    <Label htmlFor="password">Password</Label>
                    <div className="relative">
                        <Input
                            id="password"
                            {...register("password")}
                            type={showPassword ? "text" : "password"}
                            autoComplete="new-password"
                            className="pr-10"
                            placeholder="••••••••"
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

                    {/* Password Strength Checker */}
                    {watchPassword.length > 0 && (
                        <div className="mt-2 flex gap-1.5 h-1">
                            {[1, 2, 3, 4].map((level) => (
                                <div
                                    key={level}
                                    className={`h-full flex-1 rounded-full transition-colors ${passwordStrength >= level ? getStrengthColor() : 'bg-muted'}`}
                                />
                            ))}
                        </div>
                    )}
                    {errors.password && <p className="text-destructive text-xs mt-1">{errors.password.message}</p>}
                </div>

                <div>
                    <Label htmlFor="username">Username</Label>
                    <Input
                        id="username"
                        autoComplete="username"
                        {...register("username")}
                        placeholder="johndoe123"
                    />
                    {errors.username && <p className="text-destructive text-xs mt-1">{errors.username.message}</p>}
                </div>

                <div className="pt-2">
                    <Button
                        type="submit"
                        disabled={!isHydrated || isLoading}
                        className="w-full"
                    >
                        {isLoading ? "Creating Account..." : "Sign up"}
                    </Button>
                </div>
            </form>

            <div className="mt-6 text-center text-sm">
                <span className="text-muted-foreground">Already have an account? </span>
                <Link href="/login" className="text-primary font-medium hover:underline">
                    Sign in
                </Link>
            </div>
        </Card>
    )
}
