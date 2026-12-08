import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { getToken } from "next-auth/jwt"

const PUBLIC_TOP_LEVEL = new Set([
    "blog",
    "login",
    "register",
    "forgot-password",
    "reset-password",
    "about",
    "contact",
    "privacy",
    "terms",
])

function isDashboardPath(pathname: string): boolean {
    const segments = pathname.split("/").filter(Boolean)
    if (segments.length === 0 || PUBLIC_TOP_LEVEL.has(segments[0])) {
        return false
    }
    if (segments.length === 1) return true
    if (segments.length === 2) {
        return segments[1] === "posts" || segments[1] === "settings"
    }
    if (segments.length === 3) {
        return segments[1] === "posts" && segments[2] === "new"
    }
    if (segments.length === 4) {
        return segments[1] === "posts" && segments[3] === "edit"
    }
    return false
}

export async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl

    if (pathname === "/onboarding") {
        const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET })
        if (!token) {
            return NextResponse.redirect(new URL("/login", request.url))
        }
        if (typeof token.username === "string" && token.username.length > 0) {
            return NextResponse.redirect(new URL(`/${token.username}`, request.url))
        }
        return NextResponse.next()
    }

    if (!isDashboardPath(pathname)) {
        return NextResponse.next()
    }

    const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET })
    if (!token) {
        return NextResponse.redirect(new URL("/login", request.url))
    }

    if (typeof token.username !== "string" || token.username.length === 0) {
        return NextResponse.redirect(new URL("/onboarding", request.url))
    }

    return NextResponse.next()
}

export const config = {
    matcher: [
        "/((?!api|_next/static|_next/image|favicon\\.ico|robots\\.txt|sitemap\\.xml|icon\\.svg).*)",
    ],
}
