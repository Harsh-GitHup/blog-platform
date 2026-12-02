import { NextResponse } from "next/server"
import { publishDueScheduledPosts } from "@/app/actions/post-scheduling"

export const dynamic = "force-dynamic"

function extractBearerToken(request: Request): string {
    const authorization = request.headers.get("authorization")
    if (!authorization || !authorization.startsWith("Bearer ")) {
        return ""
    }
    return authorization.slice("Bearer ".length).trim()
}

async function handleCronPublish(request: Request) {
    const token = extractBearerToken(request)
    if (!token) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const result = await publishDueScheduledPosts(token)
    if (!result.success) {
        const status = result.error === "Unauthorized" ? 401 : 500
        return NextResponse.json({ error: result.error }, { status })
    }

    return NextResponse.json({
        publishedCount: result.publishedCount,
        slugs: result.slugs,
    })
}

export async function GET(request: Request) {
    return handleCronPublish(request)
}

export async function POST(request: Request) {
    return handleCronPublish(request)
}
