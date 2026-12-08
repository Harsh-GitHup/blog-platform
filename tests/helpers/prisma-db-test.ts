import { PrismaClient } from "@prisma/client"

/**
 * Builds a PrismaClient with bounded MongoDB server-selection/connect timeouts
 * so DB integration tests fail fast and disconnect cleanly when MongoDB/rs0 is unavailable.
 */
export function createBoundedPrismaClient(timeoutMs = 2500): PrismaClient {
    const rawUrl = process.env.DATABASE_URL
    if (!rawUrl) {
        return new PrismaClient()
    }

    try {
        const url = new URL(rawUrl)
        if (!url.searchParams.has("serverSelectionTimeoutMS")) {
            url.searchParams.set("serverSelectionTimeoutMS", String(timeoutMs))
        }
        if (!url.searchParams.has("connectTimeoutMS")) {
            url.searchParams.set("connectTimeoutMS", String(timeoutMs))
        }
        return new PrismaClient({
            datasources: { db: { url: url.toString() } },
        })
    } catch {
        return new PrismaClient()
    }
}
