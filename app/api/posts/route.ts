import { NextResponse } from "next/server"
import { getPublishedPosts } from "@/lib/actions/post.actions"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url)
    const rawQuery = searchParams.get("q")
    const rawCategory = searchParams.get("category")

    const query = rawQuery ? rawQuery.trim().slice(0, 100) : undefined
    const category = rawCategory ? rawCategory.trim().slice(0, 80) : undefined

    const posts = await getPublishedPosts(query || undefined, category || undefined)
    return NextResponse.json({ posts })
}
