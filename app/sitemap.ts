// app/sitemap.ts
import { MetadataRoute } from 'next'
import { PostStatus } from '@prisma/client'
import { db } from '@/lib/db'

export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'
    const now = new Date()
    
    let posts: { slug: string, updatedAt: Date }[] = [];
    try {
        posts = await db.post.findMany({
            where: {
                status: PostStatus.PUBLISHED,
                OR: [
                    { scheduledPublishAt: null },
                    { scheduledPublishAt: { isSet: false } },
                    { scheduledPublishAt: { lte: now } },
                ],
            },
            select: { slug: true, updatedAt: true },
        })
    } catch (error) {
        console.error("Sitemap generation error: failed to fetch posts")
    }
    
    const postEntries = posts.map((post) => ({
        url: `${baseUrl}/blog/${post.slug}`,
        lastModified: post.updatedAt,
    }))

    const staticEntries: MetadataRoute.Sitemap = [
        { url: `${baseUrl}/`, lastModified: now },
        { url: `${baseUrl}/blog`, lastModified: now },
        { url: `${baseUrl}/about`, lastModified: now },
        { url: `${baseUrl}/contact`, lastModified: now },
        { url: `${baseUrl}/privacy`, lastModified: now },
        { url: `${baseUrl}/terms`, lastModified: now },
    ]

    return [
        ...staticEntries,
        ...postEntries,
    ]
}
