import { createHmac, randomUUID, timingSafeEqual } from "crypto"
import { cookies } from "next/headers"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"

export const INTERACTION_SESSION_COOKIE = "blogify_interaction_session"
const ANON_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 365
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SHA256_HEX_REGEX = /^[0-9a-f]{64}$/i

export type VerifiedInteractionActor = {
    sessionId: string
    userId: string | null
}

function getSigningSecret(): string | null {
    return process.env.INTERACTION_COOKIE_SECRET || process.env.NEXTAUTH_SECRET || null
}

function signAnonId(anonId: string, secret: string): string {
    const signature = createHmac("sha256", secret).update(anonId).digest("hex")
    return `${anonId}.${signature}`
}

export function verifySignedAnonToken(raw: string | undefined, secret: string | null): string | null {
    if (!raw || !secret) return null

    const dotIndex = raw.lastIndexOf(".")
    if (dotIndex <= 0) return null

    const anonId = raw.slice(0, dotIndex)
    const signature = raw.slice(dotIndex + 1)

    if (!UUID_REGEX.test(anonId) || !SHA256_HEX_REGEX.test(signature)) {
        return null
    }

    const expectedSignature = createHmac("sha256", secret).update(anonId).digest("hex")
    const providedBuf = Buffer.from(signature, "utf8")
    const expectedBuf = Buffer.from(expectedSignature, "utf8")

    if (providedBuf.length !== expectedBuf.length) {
        return null
    }

    return timingSafeEqual(providedBuf, expectedBuf) ? anonId : null
}

/**
 * Resolves the caller's interaction identity without mutating cookies (safe for Server Components).
 */
export async function getReadOnlyInteractionActor(): Promise<VerifiedInteractionActor | null> {
    const session = await getServerSession(authOptions)
    if (session?.user?.id) {
        return {
            sessionId: `user:${session.user.id}`,
            userId: session.user.id,
        }
    }

    const cookieStore = await cookies()
    const rawToken = cookieStore.get(INTERACTION_SESSION_COOKIE)?.value
    const verifiedAnonId = verifySignedAnonToken(rawToken, getSigningSecret())

    if (!verifiedAnonId) {
        return null
    }

    return {
        sessionId: `anon:${verifiedAnonId}`,
        userId: null,
    }
}

/**
 * Resolves the caller's interaction identity for Server Actions, issuing a signed HttpOnly cookie
 * for unauthenticated readers when missing or invalid.
 */
export async function getOrIssueInteractionActor(): Promise<
    ({ ok: true } & VerifiedInteractionActor) | { ok: false; error: string }
> {
    const session = await getServerSession(authOptions)
    if (session?.user?.id) {
        return {
            ok: true,
            sessionId: `user:${session.user.id}`,
            userId: session.user.id,
        }
    }

    const secret = getSigningSecret()
    if (!secret) {
        console.error("Missing NEXTAUTH_SECRET / INTERACTION_COOKIE_SECRET for interaction cookie signing")
        return { ok: false, error: "Server configuration error" }
    }

    const cookieStore = await cookies()
    const existingToken = cookieStore.get(INTERACTION_SESSION_COOKIE)?.value
    const verifiedAnonId = verifySignedAnonToken(existingToken, secret)

    if (verifiedAnonId) {
        return {
            ok: true,
            sessionId: `anon:${verifiedAnonId}`,
            userId: null,
        }
    }

    const freshAnonId = randomUUID()
    cookieStore.set(INTERACTION_SESSION_COOKIE, signAnonId(freshAnonId, secret), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: ANON_SESSION_MAX_AGE_SECONDS,
    })

    return {
        ok: true,
        sessionId: `anon:${freshAnonId}`,
        userId: null,
    }
}
