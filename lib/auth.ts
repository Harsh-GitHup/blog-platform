import { NextAuthOptions, DefaultSession } from "next-auth"
import type { Adapter } from "next-auth/adapters"
import GoogleProvider from "next-auth/providers/google"
import GithubProvider from "next-auth/providers/github"
import CredentialsProvider from "next-auth/providers/credentials"
import { PrismaAdapter } from "@next-auth/prisma-adapter"
import { db } from "@/lib/db"
import { clearRateLimitBucket, getClientIp, rateLimit } from "@/lib/rate-limit"
import bcrypt from "bcryptjs"

declare module "next-auth" {
    interface Session {
        user: {
            id: string
            role?: string
            username?: string | null
        } & DefaultSession["user"]
    }

    interface User {
        role?: string
        username?: string | null
    }
}

declare module "next-auth/jwt" {
    interface JWT {
        id?: string
        role?: string
        username?: string | null
    }
}

export const authOptions: NextAuthOptions = {
    adapter: PrismaAdapter(db) as Adapter,
    session: { strategy: "jwt" },
    secret: process.env.NEXTAUTH_SECRET,
    providers: [
        GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID ?? "",
            clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
        }),
        GithubProvider({
            clientId: process.env.GITHUB_ID ?? "",
            clientSecret: process.env.GITHUB_SECRET ?? "",
        }),
        CredentialsProvider({
            name: "Credentials",
            credentials: {
                email: { label: "Email", type: "email" },
                password: { label: "Password", type: "password" },
            },
            async authorize(credentials) {
                const identifier = credentials?.email?.trim() ?? ""
                const clientIp = await getClientIp()
                const rateLimitIdentifier = identifier
                    ? `${clientIp}:${identifier.toLowerCase()}`
                    : undefined

                const authLimit = await rateLimit({
                    action: "auth-attempt",
                    identifier: rateLimitIdentifier,
                    limit: 5,
                    windowMs: 900_000,
                })
                if (!authLimit.ok) {
                    throw new Error(authLimit.error)
                }

                if (!identifier || !credentials?.password) {
                    throw new Error("Invalid credentials")
                }

                let user
                try {
                    user = await db.user.findFirst({
                        where: {
                            OR: [
                                { email: { equals: identifier, mode: "insensitive" } },
                                { username: { equals: identifier, mode: "insensitive" } },
                            ],
                        },
                    })
                } catch (error) {
                    console.error("AUTH_DB_ERROR:", error instanceof Error ? error.message : error)
                    throw new Error("Database unavailable. Please try again later.")
                }

                if (!user || !user.password) {
                    throw new Error("Invalid credentials")
                }
                const isCorrectPassword = await bcrypt.compare(
                    credentials.password,
                    user.password
                )
                if (!isCorrectPassword) {
                    throw new Error("Invalid credentials")
                }
                await clearRateLimitBucket({
                    action: "auth-attempt",
                    identifier: rateLimitIdentifier,
                })
                return user
            },
        }),
    ],
    pages: {
        signIn: "/login",
    },
    callbacks: {
        async jwt({ token, user, trigger }) {
            if (user) {
                token.id = user.id
                token.role = user.role
                token.username = user.username
            }

            if (trigger === "update" && token.id) {
                const dbUser = await db.user.findUnique({
                    where: { id: token.id },
                    select: {
                        username: true,
                        role: true,
                        name: true,
                        email: true,
                        image: true,
                    },
                })
                if (dbUser) {
                    token.username = dbUser.username
                    token.role = dbUser.role
                    token.name = dbUser.name
                    token.email = dbUser.email
                    token.picture = dbUser.image
                }
            }

            return token
        },
        async session({ session, token }) {
            if (session.user) {
                session.user.id = token.id ?? ""
                session.user.role = token.role
                session.user.username = token.username ?? null
            }
            return session
        },
    },
}
