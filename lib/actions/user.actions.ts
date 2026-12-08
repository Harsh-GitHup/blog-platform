// lib/actions/user.actions.ts
"use server"

import { createHash, randomBytes } from "crypto"
import { db } from "@/lib/db"
import bcrypt from "bcryptjs"
import { revalidatePath } from "next/cache"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { z } from "zod"
import { hasErrorCode } from "@/app/actions/post-visibility"
import { rateLimit } from "@/lib/rate-limit"
import { extractUploadThingKey, isValidObjectId } from "@/lib/utils"
import { deleteUploadThingFiles } from "@/lib/uploadthing-server"

const USERNAME_REGEX = /^[a-zA-Z0-9_]+$/
const RESERVED_USERNAMES = new Set([
    "blog",
    "login",
    "register",
    "forgot-password",
    "reset-password",
    "about",
    "contact",
    "privacy",
    "terms",
    "onboarding",
    "api",
    "sitemap",
    "robots",
])

const passwordSchema = z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password must be at most 72 characters")

const usernameSchema = z
    .string()
    .trim()
    .min(5, "Invalid username format. Must be at least 5 characters and alphanumeric.")
    .max(30, "Username must be at most 30 characters")
    .regex(
        USERNAME_REGEX,
        "Invalid username format. Must be at least 5 characters and alphanumeric."
    )
    .transform((val) => val.toLowerCase())
    .refine((val) => !RESERVED_USERNAMES.has(val), "This username is reserved")

const registerSchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, "Name must be at least 2 characters")
        .max(100, "Name must be at most 100 characters")
        .optional(),
    email: z
        .string()
        .trim()
        .email("Invalid email address")
        .transform((val) => val.toLowerCase()),
    password: passwordSchema,
    username: usernameSchema,
})

const updateProfileSchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, "Name must be at least 2 characters.")
        .max(100, "Name must be at most 100 characters.")
        .optional(),
    username: usernameSchema.optional(),
    email: z
        .string()
        .trim()
        .email("Invalid email address")
        .transform((val) => val.toLowerCase())
        .optional(),
    image: z
        .string()
        .trim()
        .refine(
            (val) => val === "" || (val.startsWith("/") && !val.startsWith("//")) || /^https?:\/\//i.test(val),
            "Invalid image URL"
        )
        .optional(),
})

const emailSchema = z
    .string()
    .trim()
    .email("Invalid email address")
    .transform((val) => val.toLowerCase())

function hashResetToken(rawToken: string): string {
    return createHash("sha256").update(rawToken).digest("hex")
}

// Define the expected shape of the data
type RegisterInput = {
    name?: string
    email: string
    password: string
    username: string
}

export async function registerUser(data: RegisterInput) {
    try {
        const rateLimitResult = await rateLimit({
            action: "register-user",
            limit: 5,
            windowMs: 900_000,
        })
        if (!rateLimitResult.ok) {
            return { success: false, error: rateLimitResult.error }
        }

        const parsed = registerSchema.safeParse({
            ...data,
            name: typeof data?.name === "string" && data.name.trim() === "" ? undefined : data?.name,
        })
        if (!parsed.success) {
            return { success: false, error: parsed.error.issues[0]?.message || "Invalid registration fields" }
        }

        const { email, password, name, username } = parsed.data

        const existingEmail =
            (await db.user.findUnique({ where: { email } })) ??
            (await db.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } } }))
        if (existingEmail) return { success: false, error: "Email already exists" }

        const existingUsername =
            (await db.user.findUnique({ where: { username } })) ??
            (await db.user.findFirst({ where: { username: { equals: username, mode: "insensitive" } } }))
        if (existingUsername) return { success: false, error: "Username already taken" }

        const hashedPassword = await bcrypt.hash(password, 12)

        await db.user.create({
            data: {
                email,
                name,
                username,
                password: hashedPassword,
                role: "READER",
            },
        })

        return { success: true }
    } catch (error) {
        if (hasErrorCode(error, "P2002")) {
            return { success: false, error: "Email or username already exists" }
        }
        console.error("REGISTRATION_ERROR", error)
        return { success: false, error: "Internal Server Error" }
    }
}

export async function updateProfile(
    userId: string,
    data: { name?: string; image?: string; username?: string; email?: string }
) {
    try {
        const session = await getServerSession(authOptions)
        if (!session?.user?.id || session.user.id !== userId) {
            return { success: false, error: "Unauthorized" }
        }
        if (!isValidObjectId(userId)) {
            return { success: false, error: "Invalid ID" }
        }

        const rateLimitResult = await rateLimit({
            action: "update-profile",
            identifier: session.user.id,
            limit: 20,
            windowMs: 60_000,
        })
        if (!rateLimitResult.ok) {
            return { success: false, error: rateLimitResult.error }
        }

        const parsed = updateProfileSchema.safeParse(data)
        if (!parsed.success) {
            return { success: false, error: parsed.error.issues[0]?.message || "Invalid profile data" }
        }

        const cleanData = parsed.data

        if (cleanData.username) {
            const existingUsername =
                (await db.user.findUnique({ where: { username: cleanData.username } })) ??
                (await db.user.findFirst({
                    where: { username: { equals: cleanData.username, mode: "insensitive" } },
                }))
            if (existingUsername && existingUsername.id !== userId) {
                return { success: false, error: "Username already taken" }
            }
        }

        if (cleanData.email) {
            const existingEmail =
                (await db.user.findUnique({ where: { email: cleanData.email } })) ??
                (await db.user.findFirst({
                    where: { email: { equals: cleanData.email, mode: "insensitive" } },
                }))
            if (existingEmail && existingEmail.id !== userId) {
                return { success: false, error: "Email already exists" }
            }
        }

        const existingUser = await db.user.findUnique({
            where: { id: userId },
            select: { image: true },
        })

        await db.user.update({
            where: { id: userId },
            data: {
                ...(cleanData.name !== undefined && { name: cleanData.name }),
                ...(cleanData.image !== undefined && { image: cleanData.image || null }),
                ...(cleanData.username !== undefined && { username: cleanData.username }),
                ...(cleanData.email !== undefined && { email: cleanData.email }),
            },
        })

        if (
            cleanData.image !== undefined &&
            existingUser?.image &&
            cleanData.image !== existingUser.image
        ) {
            const oldKey = extractUploadThingKey(existingUser.image)
            if (oldKey) {
                await deleteUploadThingFiles([oldKey])
            }
        }

        revalidatePath(`/${session.user.username || "admin"}/settings`)
        if (cleanData.username && cleanData.username !== session.user.username) {
            revalidatePath(`/${cleanData.username}/settings`)
            revalidatePath(`/${cleanData.username}`)
        }
        return { success: true }
    } catch (error) {
        if (hasErrorCode(error, "P2002")) {
            return { success: false, error: "Email or username already exists" }
        }
        console.error("UPDATE_PROFILE_ERROR", error)
        return { success: false, error: "Failed to update profile" }
    }
}

export async function updatePassword(userId: string, currentPassword?: string, newPassword?: string) {
    try {
        const session = await getServerSession(authOptions)
        if (!session?.user?.id || session.user.id !== userId) {
            return { success: false, error: "Unauthorized" }
        }
        if (!isValidObjectId(userId)) {
            return { success: false, error: "Invalid ID" }
        }

        const rateLimitResult = await rateLimit({
            action: "update-password",
            identifier: session.user.id,
            limit: 10,
            windowMs: 60_000,
        })
        if (!rateLimitResult.ok) {
            return { success: false, error: rateLimitResult.error }
        }

        const parsedPassword = passwordSchema.safeParse(newPassword)
        if (!parsedPassword.success) {
            return {
                success: false,
                error: parsedPassword.error.issues[0]?.message || "Invalid new password",
            }
        }

        const user = await db.user.findUnique({
            where: { id: userId },
        })

        if (!user) {
            return { success: false, error: "User not found" }
        }

        // If user has a password set, they must provide the current password
        if (user.password) {
            if (!currentPassword) {
                return { success: false, error: "Current password is required" }
            }
            const isValid = await bcrypt.compare(currentPassword, user.password)
            if (!isValid) {
                return { success: false, error: "Incorrect current password" }
            }
        }

        const hashedPassword = await bcrypt.hash(parsedPassword.data, 12)

        await db.user.update({
            where: { id: userId },
            data: { password: hashedPassword },
        })

        return { success: true }
    } catch (error) {
        console.error("UPDATE_PASSWORD_ERROR", error)
        return { success: false, error: "Failed to update password" }
    }
}

export async function requestPasswordReset(email: string) {
    try {
        const rateLimitResult = await rateLimit({
            action: "request-password-reset",
            limit: 5,
            windowMs: 900_000,
        })
        if (!rateLimitResult.ok) {
            return { success: false, error: rateLimitResult.error }
        }

        const parsedEmail = emailSchema.safeParse(email)
        if (!parsedEmail.success) {
            return { success: false, error: "Invalid email address" }
        }

        const normalizedEmail = parsedEmail.data
        const user =
            (await db.user.findUnique({ where: { email: normalizedEmail } })) ??
            (await db.user.findFirst({
                where: { email: { equals: normalizedEmail, mode: "insensitive" } },
            }))
        if (!user) {
            // Prevent email enumeration
            return { success: true }
        }

        const rawToken = randomBytes(32).toString("hex")
        const tokenHash = hashResetToken(rawToken)
        const expires = new Date(Date.now() + 1000 * 60 * 60) // 1 hour

        await db.passwordResetToken.deleteMany({
            where: { email: normalizedEmail },
        })

        await db.passwordResetToken.create({
            data: {
                email: normalizedEmail,
                token: tokenHash,
                expires,
            },
        })

        if (process.env.NODE_ENV !== "production") {
            const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"
            console.log(`\n=========================================`)
            console.log(`PASSWORD RESET LINK FOR ${normalizedEmail}:`)
            console.log(`${baseUrl}/reset-password?token=${rawToken}`)
            console.log(`=========================================\n`)
        }

        return { success: true }
    } catch (error) {
        console.error("PASSWORD_RESET_REQUEST_ERROR", error)
        return { success: false, error: "Failed to process request" }
    }
}

export async function resetPassword(token: string, password: string) {
    try {
        const rateLimitResult = await rateLimit({
            action: "reset-password",
            limit: 10,
            windowMs: 900_000,
        })
        if (!rateLimitResult.ok) {
            return { success: false, error: rateLimitResult.error }
        }

        const parsed = z
            .object({
                token: z.string().trim().min(1, "Invalid token"),
                password: passwordSchema,
            })
            .safeParse({ token, password })

        if (!parsed.success) {
            return {
                success: false,
                error: parsed.error.issues[0]?.message || "Invalid reset payload",
            }
        }

        const tokenHash = hashResetToken(parsed.data.token)
        const resetToken = await db.passwordResetToken.findUnique({
            where: { token: tokenHash },
        })

        if (!resetToken) {
            return { success: false, error: "Invalid token" }
        }

        if (new Date() > resetToken.expires) {
            await db.passwordResetToken.deleteMany({
                where: { id: resetToken.id },
            })
            return { success: false, error: "Token has expired" }
        }

        // Consume the single-use reset token before updating the password so concurrent requests cannot replay it.
        const consumed = await db.passwordResetToken.deleteMany({
            where: { id: resetToken.id },
        })
        if (consumed?.count === 0) {
            return { success: false, error: "Invalid token" }
        }

        const hashedPassword = await bcrypt.hash(parsed.data.password, 12)

        await db.user.update({
            where: { email: resetToken.email },
            data: { password: hashedPassword },
        })

        return { success: true }
    } catch (error) {
        console.error("RESET_PASSWORD_ERROR", error)
        return { success: false, error: "Failed to reset password" }
    }
}