import { headers } from "next/headers"

export type RateLimitOptions = {
    action: string
    identifier?: string | null
    limit: number
    windowMs: number
}

export type RateLimitResult =
    | { ok: true }
    | { ok: false; error: string; retryAfter: number }

type RateLimitBucket = {
    count: number
    resetAt: number
}

// shortcut: in-memory fixed window resets per serverless instance; replace with Redis/Upstash if multi-instance horizontal scaling is added.
const buckets = new Map<string, RateLimitBucket>()
const MAX_ENTRIES = 2000
const PROTECTED_AUTH_PREFIXES = [
    "auth-attempt:",
    "register-user:",
    "request-password-reset:",
    "reset-password:",
]

export const RATE_LIMIT_ERROR = "Too many requests. Try again shortly."

export async function getClientIp(): Promise<string> {
    try {
        if (typeof headers !== "function") return "unknown"
        const headerStore = await headers()
        const forwarded = headerStore.get("x-forwarded-for")
        if (forwarded) {
            const firstIp = forwarded.split(",")[0]?.trim()
            if (firstIp) return firstIp
        }
        return headerStore.get("x-real-ip")?.trim() || "unknown"
    } catch {
        return "unknown"
    }
}

function pruneBuckets(now: number) {
    if (buckets.size < MAX_ENTRIES) return
    for (const [entryKey, bucket] of buckets) {
        if (bucket.resetAt <= now) {
            buckets.delete(entryKey)
        }
    }
    if (buckets.size < MAX_ENTRIES) return

    // Evict lowest-priority non-auth buckets first so arbitrary action churn cannot wipe active auth lockouts.
    for (const entryKey of buckets.keys()) {
        if (buckets.size < MAX_ENTRIES) break
        if (!PROTECTED_AUTH_PREFIXES.some((prefix) => entryKey.startsWith(prefix))) {
            buckets.delete(entryKey)
        }
    }
    while (buckets.size >= MAX_ENTRIES) {
        const oldestKey = buckets.keys().next().value
        if (!oldestKey) break
        buckets.delete(oldestKey)
    }
}

async function getRateLimitKey(action: string, identifier?: string | null): Promise<string> {
    const trimmedIdentifier = typeof identifier === "string" ? identifier.trim() : ""
    const scopedId = trimmedIdentifier ? `user:${trimmedIdentifier}` : `ip:${await getClientIp()}`
    return `${action}:${scopedId}`
}

export async function rateLimit({
    action,
    identifier,
    limit,
    windowMs,
}: RateLimitOptions): Promise<RateLimitResult> {
    const key = await getRateLimitKey(action, identifier)
    const now = Date.now()

    pruneBuckets(now)

    const existing = buckets.get(key)
    if (!existing || existing.resetAt <= now) {
        buckets.set(key, { count: 1, resetAt: now + windowMs })
        return { ok: true }
    }

    if (existing.count >= limit) {
        const retryAfter = Math.max(1, Math.ceil((existing.resetAt - now) / 1000))
        return { ok: false, error: RATE_LIMIT_ERROR, retryAfter }
    }

    existing.count += 1
    return { ok: true }
}

export async function clearRateLimitBucket({
    action,
    identifier,
}: {
    action: string
    identifier?: string | null
}): Promise<void> {
    const key = await getRateLimitKey(action, identifier)
    buckets.delete(key)
}

export function _clearRateLimits() {
    buckets.clear()
}
