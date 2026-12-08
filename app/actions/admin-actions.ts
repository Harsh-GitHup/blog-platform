"use server"

import { db } from "@/lib/db"
import { UTApi } from "uploadthing/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { rateLimit } from "@/lib/rate-limit"
import {
    extractUploadThingKey,
    extractUploadThingKeysFromHtml,
} from "@/lib/utils"

const utapi = new UTApi()

export async function cleanupOrphanedImages() {
    const session = await getServerSession(authOptions)

    // Ensure only admins (verified against live DB role) can trigger this
    if (!session?.user?.id || session.user.role !== "ADMIN") {
        return { success: false, message: "Unauthorized" }
    }

    const rateLimitResult = await rateLimit({
        action: "cleanup-orphaned-images",
        identifier: session.user.id,
        limit: 10,
        windowMs: 60_000,
    })
    if (!rateLimitResult.ok) {
        return { success: false, message: rateLimitResult.error, error: rateLimitResult.error }
    }

    const currentUser = await db.user.findUnique({
        where: { id: session.user.id },
        select: { role: true },
    })
    if (!currentUser || currentUser.role !== "ADMIN") {
        return { success: false, message: "Unauthorized" }
    }

    try {
        // 1. Fetch all files from UploadThing
        const allFiles: Array<{ key: string; status?: string }> = []
        let hasMore = true
        let offset = 0
        const limit = 500

        while (hasMore) {
            const result = await utapi.listFiles({ limit, offset })
            allFiles.push(...result.files)
            hasMore = result.hasMore
            offset += limit
        }
        const uploadThingKeys = allFiles
            .filter((f) => !f.status || f.status === "Uploaded")
            .map((f) => f.key)

        // 2. Fetch all referenced images from MongoDB
        
        // Users (profile pictures)
        const users = await db.user.findMany({
            where: { image: { not: null } },
            select: { image: true }
        })
        const userImageUrls = users.map(u => u.image).filter(Boolean) as string[]

        // Posts (cover images and content)
        const posts = await db.post.findMany({
            where: {
                OR: [
                    { image: { not: null } },
                    { content: { contains: "utfs.io/f/" } },
                    { content: { contains: ".ufs.sh/f/" } },
                ],
            },
            select: { image: true, content: true }
        })
        const postImageUrls = posts.map(p => p.image).filter(Boolean) as string[]

        // Extract UploadThing keys embedded in post content (Rich Text Editor)
        const contentKeys = new Set<string>()
        for (const p of posts) {
            for (const key of extractUploadThingKeysFromHtml(p.content)) {
                contentKeys.add(key)
            }
        }

        const dbKeys = new Set<string>([
            ...userImageUrls.map(extractUploadThingKey).filter(Boolean) as string[],
            ...postImageUrls.map(extractUploadThingKey).filter(Boolean) as string[],
            ...Array.from(contentKeys)
        ])

        // 3. Find orphaned keys
        const orphanedKeys = uploadThingKeys.filter(key => !dbKeys.has(key))

        if (orphanedKeys.length > 0) {
            // Delete orphaned files from UploadThing
            await utapi.deleteFiles(orphanedKeys)
        }

        return { 
            success: true, 
            message: `Cleanup complete. Found and deleted ${orphanedKeys.length} orphaned images.`,
            deletedCount: orphanedKeys.length
        }

    } catch (error: unknown) {
        console.error("CLEANUP_ERROR:", error)
        return { success: false, message: "An error occurred during cleanup." }
    }
}
