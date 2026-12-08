/** @jest-environment node */

import { createHash } from "crypto"
import { PostStatus } from "@prisma/client"
import { getServerSession } from "next-auth"
import { headers } from "next/headers"
import { redirect, notFound } from "next/navigation"
import { db } from "@/lib/db"

const mockDeleteFiles = jest.fn()

jest.mock("next-auth", () => ({
    getServerSession: jest.fn(),
}))

jest.mock("@/lib/auth", () => ({
    authOptions: {},
}))

jest.mock("next/headers", () => ({
    headers: jest.fn(),
    cookies: jest.fn(() => ({
        get: jest.fn(),
        set: jest.fn(),
    })),
}))

jest.mock("next/cache", () => ({
    revalidatePath: jest.fn(),
}))

jest.mock("next/navigation", () => ({
    redirect: jest.fn((url: string) => {
        throw new Error(`NEXT_REDIRECT:${url}`)
    }),
    notFound: jest.fn(() => {
        throw new Error("NEXT_NOT_FOUND")
    }),
}))

jest.mock("@/lib/pusher", () => ({
    pusherServer: null,
    pusherClient: null,
}))

jest.mock("uploadthing/server", () => {
    class MockUTApi {
        deleteFiles = (...args: unknown[]) => mockDeleteFiles(...args)
    }
    class MockUploadThingError extends Error {
        code?: string
        constructor(init: string | { code?: string; message?: string }) {
            super(typeof init === "string" ? init : init.message ?? "UploadThingError")
            if (typeof init === "object" && init !== null) {
                this.code = init.code
            }
        }
    }
    return {
        UTApi: MockUTApi,
        UploadThingError: MockUploadThingError,
    }
})

jest.mock("bcryptjs", () => ({
    hash: jest.fn(async () => "hashed-pw"),
    compare: jest.fn(async () => true),
}))

jest.mock("@/lib/db", () => ({
    db: {
        user: {
            findUnique: jest.fn(),
            findFirst: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
        },
        post: {
            findUnique: jest.fn(),
            findMany: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            updateMany: jest.fn(),
            delete: jest.fn(),
        },
        comment: {
            findUnique: jest.fn(),
            findMany: jest.fn(),
            deleteMany: jest.fn(),
        },
        commentLike: {
            deleteMany: jest.fn(),
        },
        like: {
            deleteMany: jest.fn(),
        },
        bookmark: {
            deleteMany: jest.fn(),
        },
        passwordResetToken: {
            deleteMany: jest.fn(),
            create: jest.fn(),
            findUnique: jest.fn(),
        },
    },
}))

import {
    createPost,
    updatePost,
    deletePost,
    incrementViewCount,
} from "@/lib/actions/post.actions"
import {
    registerUser,
    updateProfile,
    requestPasswordReset,
    resetPassword,
} from "@/lib/actions/user.actions"
import {
    likePost,
    addComment,
    likeComment,
    toggleBookmark,
} from "@/app/actions/post-interactions"
import { schedulePost, unschedulePost, publishDueScheduledPosts } from "@/app/actions/post-scheduling"
import { cleanupOrphanedImages } from "@/app/actions/admin-actions"
import { ourFileRouter } from "@/app/api/uploadthing/core"
import DashboardLayout from "@/app/(dashboard)/[username]/layout"
import EditPostPage from "@/app/(dashboard)/[username]/posts/[id]/edit/page"
import { _clearRateLimits, rateLimit } from "@/lib/rate-limit"
import { isValidObjectId, extractUploadThingKey, extractUploadThingKeysFromHtml } from "@/lib/utils"

const mockSession = getServerSession as jest.Mock
const mockHeaders = headers as jest.Mock

const USER_ID = "507f1f77bcf86cd799439011"
const POST_ID = "507f1f77bcf86cd799439021"
const COMMENT_ID = "507f1f77bcf86cd799439031"

describe("Audit Remediation Hardening Suite", () => {
    const originalEnv = { ...process.env }

    beforeEach(() => {
        jest.clearAllMocks()
        _clearRateLimits()
        process.env = { ...originalEnv, NEXTAUTH_SECRET: "test-secret-32-characters-minimum" }
        mockHeaders.mockResolvedValue(new Headers({ "x-forwarded-for": "203.0.113.10" }))
    })

    afterAll(() => {
        process.env = originalEnv
    })

    describe("ObjectId validation and Prisma error hardening", () => {
        it("validates 24-char hex ObjectIds and rejects malformed IDs before Prisma", async () => {
            expect(isValidObjectId(POST_ID)).toBe(true)
            expect(isValidObjectId("not-an-objectid")).toBe(false)
            expect(isValidObjectId("507f1f77bcf86cd79943901")).toBe(false)

            mockSession.mockResolvedValue({ user: { id: USER_ID, username: "alice" } })

            expect(
                await createPost({
                    title: "Bad Category",
                    slug: "bad-category",
                    content: "Hello world content",
                    categoryId: "bad-cat-id",
                    tagIds: [],
                })
            ).toEqual({ success: false, error: "Invalid category ID" })

            expect(
                await createPost({
                    title: "Bad Tags",
                    slug: "bad-tags",
                    content: "Hello world content",
                    tagIds: ["bad-tag"],
                })
            ).toEqual({ success: false, error: "Invalid tag ID" })

            expect(await updatePost("bad-id", { title: "Updated" })).toEqual({
                success: false,
                error: "Invalid ID",
            })
            expect(await deletePost("bad-id")).toEqual({
                success: false,
                error: "Invalid ID",
            })
            expect(await likePost("bad-id")).toEqual({
                success: false,
                error: "Post not found or unavailable",
            })
            expect(await addComment("bad-id", "hi")).toEqual({
                success: false,
                error: "Post not found or unavailable",
            })
            expect(await toggleBookmark("bad-id")).toEqual({
                success: false,
                error: "Post not found or unavailable",
            })
            expect(await schedulePost("bad-id", new Date(Date.now() + 60_000))).toEqual({
                success: false,
                error: "Post not found",
            })
            expect(await unschedulePost("bad-id")).toEqual({
                success: false,
                error: "Post not found",
            })

            ;(db.post.findUnique as jest.Mock).mockResolvedValue({
                id: POST_ID,
                slug: "live",
                status: PostStatus.PUBLISHED,
                scheduledPublishAt: null,
            })
            expect(await addComment(POST_ID, "reply", "bad-parent")).toEqual({
                success: false,
                error: "Comment not found",
            })
            expect(await likeComment("bad-comment", POST_ID)).toEqual({
                success: false,
                error: "Comment not found",
            })

            expect(db.post.create).not.toHaveBeenCalled()
            expect(db.post.update).not.toHaveBeenCalled()
            expect(db.post.delete).not.toHaveBeenCalled()
            expect(db.comment.findUnique).not.toHaveBeenCalled()
        })

        it("EditPostPage calls notFound() on malformed ObjectId without querying DB", async () => {
            mockSession.mockResolvedValue({ user: { id: USER_ID, username: "alice" } })

            await expect(
                EditPostPage({
                    params: Promise.resolve({ id: "invalid-post-id", username: "alice" }),
                })
            ).rejects.toThrow("NEXT_NOT_FOUND")

            expect(notFound).toHaveBeenCalled()
            expect(db.post.findUnique).not.toHaveBeenCalled()
        })

        it("handles P2002 duplicate slug conflicts cleanly and avoids leaking raw deletePost errors", async () => {
            mockSession.mockResolvedValue({ user: { id: USER_ID, username: "alice" } })
            ;(db.post.create as jest.Mock).mockRejectedValue({ code: "P2002" })

            const createRes = await createPost({
                title: "Duplicate",
                slug: "dup-slug",
                content: "Content body here",
                tagIds: [],
            })
            expect(createRes).toEqual({
                success: false,
                error: "A post with this URL slug already exists",
            })

            ;(db.post.findUnique as jest.Mock).mockResolvedValue({
                id: POST_ID,
                authorId: USER_ID,
                image: null,
                content: "<p>Body</p>",
                status: PostStatus.DRAFT,
                publishedAt: null,
            })
            ;(db.post.update as jest.Mock).mockRejectedValue({ code: "P2002" })
            const updateRes = await updatePost(POST_ID, { slug: "taken-slug" })
            expect(updateRes).toEqual({
                success: false,
                error: "A post with this URL slug already exists",
            })

            const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {})
            ;(db.comment.findMany as jest.Mock).mockRejectedValue(
                new Error("Internal MongoDB URI leak details")
            )
            const deleteRes = await deletePost(POST_ID)
            consoleSpy.mockRestore()
            expect(deleteRes).toEqual({ success: false, error: "Failed to delete post" })
            expect(deleteRes.error).not.toContain("MongoDB")
        })
    })

    describe("UploadThing cleanup, v6 dot keys & 403 error", () => {
        it("extracts legacy v6 keys containing dots and deletes orphaned keys on deletePost and updatePost", async () => {
            expect(extractUploadThingKey("https://utfs.io/f/abc123_cover.v6.png")).toBe(
                "abc123_cover.v6.png"
            )
            expect(
                extractUploadThingKeysFromHtml(
                    '<p><img src="https://app.ufs.sh/f/inline.1.webp" /><img src="https://utfs.io/f/inline.2.jpg" /></p>'
                )
            ).toEqual(["inline.1.webp", "inline.2.jpg"])

            mockSession.mockResolvedValue({ user: { id: USER_ID, username: "alice" } })
            mockDeleteFiles.mockResolvedValue({ success: true, deletedCount: 2 })

            ;(db.post.findUnique as jest.Mock).mockResolvedValue({
                id: POST_ID,
                authorId: USER_ID,
                image: "https://utfs.io/f/old-cover.png",
                content:
                    '<p><img src="https://app.ufs.sh/f/keep-inline.png" /><img src="https://app.ufs.sh/f/removed-inline.png" /></p>',
                status: PostStatus.DRAFT,
                publishedAt: null,
            })
            ;(db.post.update as jest.Mock).mockResolvedValue({ id: POST_ID, slug: "updated" })

            const updateRes = await updatePost(POST_ID, {
                image: "https://app.ufs.sh/f/new-cover.png",
                content: '<p><img src="https://app.ufs.sh/f/keep-inline.png" /></p>',
            })
            expect(updateRes.success).toBe(true)
            expect(mockDeleteFiles).toHaveBeenCalledWith(
                expect.arrayContaining(["old-cover.png", "removed-inline.png"])
            )
            expect(mockDeleteFiles.mock.calls[0][0]).not.toContain("keep-inline.png")

            mockDeleteFiles.mockClear()
            mockDeleteFiles.mockRejectedValueOnce(new Error("Transient UploadThing outage"))
            ;(db.comment.findMany as jest.Mock).mockResolvedValue([])

            const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {})
            const deleteRes = await deletePost(POST_ID)
            consoleSpy.mockRestore()
            expect(deleteRes).toEqual({ success: true })
            expect(mockDeleteFiles).toHaveBeenCalledWith(
                expect.arrayContaining(["old-cover.png", "keep-inline.png", "removed-inline.png"])
            )
        })

        it("deletes previous UploadThing avatar on updateProfile", async () => {
            mockSession.mockResolvedValue({ user: { id: USER_ID, username: "alice" } })
            ;(db.user.findUnique as jest.Mock).mockResolvedValue({
                image: "https://utfs.io/f/old-avatar.jpg",
            })
            ;(db.user.update as jest.Mock).mockResolvedValue({ id: USER_ID })
            mockDeleteFiles.mockResolvedValue({ success: true, deletedCount: 1 })

            const res = await updateProfile(USER_ID, {
                image: "https://app.ufs.sh/f/new-avatar.jpg",
            })

            expect(res).toEqual({ success: true })
            expect(mockDeleteFiles).toHaveBeenCalledWith(["old-avatar.jpg"])
        })

        it("UploadThing middleware throws FORBIDDEN error code when unauthenticated", async () => {
            const route = ourFileRouter.imageUploader as unknown as {
                middleware: (opts: { req: Request; files: unknown[]; input: unknown }) => Promise<unknown>
            }
            mockSession.mockResolvedValueOnce(null)

            await expect(
                route.middleware({ req: {} as Request, files: [], input: undefined })
            ).rejects.toMatchObject({
                code: "FORBIDDEN",
                message: "Unauthorized",
            })
        })
    })

    describe("Auth validation, hashed password reset tokens & OAuth redirects", () => {
        it("normalizes email and enforces strong passwords in registerUser and resetPassword", async () => {
            const weakRegister = await registerUser({
                name: "Alice",
                email: "Alice@Example.com",
                password: "short",
                username: "alice_user",
            })
            expect(weakRegister.success).toBe(false)
            expect(db.user.create).not.toHaveBeenCalled()

            ;(db.user.findUnique as jest.Mock).mockResolvedValue(null)
            ;(db.user.create as jest.Mock).mockResolvedValue({ id: USER_ID })

            const okRegister = await registerUser({
                name: "Alice Smith",
                email: "  Alice@Example.com  ",
                password: "ValidPassword123!",
                username: "alice_user",
            })
            expect(okRegister).toEqual({ success: true })
            expect(db.user.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    email: "alice@example.com",
                    username: "alice_user",
                }),
            })

            const weakReset = await resetPassword("some-token", "123456")
            expect(weakReset.success).toBe(false)
            expect(db.passwordResetToken.findUnique).not.toHaveBeenCalled()
        })

        it("stores SHA-256 hashed reset token, suppresses production console logs, and verifies hashed token on reset", async () => {
            Object.defineProperty(process.env, "NODE_ENV", { value: "production", configurable: true })
            const logSpy = jest.spyOn(console, "log").mockImplementation(() => {})
            ;(db.user.findUnique as jest.Mock).mockResolvedValue({
                id: USER_ID,
                email: "alice@example.com",
            })
            ;(db.passwordResetToken.create as jest.Mock).mockResolvedValue({ id: "tok-1" })

            const reqRes = await requestPasswordReset("Alice@Example.com")
            expect(reqRes).toEqual({ success: true })
            expect(logSpy).not.toHaveBeenCalled()
            logSpy.mockRestore()

            const createdToken = (db.passwordResetToken.create as jest.Mock).mock.calls[0][0].data.token
            expect(createdToken).toMatch(/^[a-f0-9]{64}$/)

            const rawToken = "raw-reset-token-abc"
            const expectedHash = createHash("sha256").update(rawToken).digest("hex")
            ;(db.passwordResetToken.findUnique as jest.Mock).mockResolvedValue({
                id: "tok-2",
                email: "alice@example.com",
                token: expectedHash,
                expires: new Date(Date.now() + 60_000),
            })

            const resetRes = await resetPassword(rawToken, "NewStrongPass123!")
            expect(resetRes).toEqual({ success: true })
            expect(db.passwordResetToken.findUnique).toHaveBeenCalledWith({
                where: { token: expectedHash },
            })
            expect(db.user.update).toHaveBeenCalledWith({
                where: { email: "alice@example.com" },
                data: { password: "hashed-pw" },
            })
        })

        it("redirects unauthenticated dashboard visitors to /login and OAuth users without username to /onboarding", async () => {
            mockSession.mockResolvedValueOnce(null)
            await expect(
                DashboardLayout({
                    children: null,
                    params: Promise.resolve({ username: "alice" }),
                })
            ).rejects.toThrow("NEXT_REDIRECT:/login")
            expect(redirect).toHaveBeenCalledWith("/login")

            mockSession.mockResolvedValueOnce({ user: { id: USER_ID, username: null } })
            await expect(
                DashboardLayout({
                    children: null,
                    params: Promise.resolve({ username: "admin" }),
                })
            ).rejects.toThrow("NEXT_REDIRECT:/onboarding")
            expect(redirect).toHaveBeenCalledWith("/onboarding")
        })
    })

    describe("Rate limiting, validation, and view counting", () => {
        it("enforces rateLimit docs contract with retryAfter and blocks excessive Server Action requests before Prisma", async () => {
            expect(
                await rateLimit({ action: "unit-key", identifier: "u1", limit: 2, windowMs: 60_000 })
            ).toEqual({ ok: true })
            expect(
                await rateLimit({ action: "unit-key", identifier: "u1", limit: 2, windowMs: 60_000 })
            ).toEqual({ ok: true })

            const blocked = await rateLimit({
                action: "unit-key",
                identifier: "u1",
                limit: 2,
                windowMs: 60_000,
            })
            expect(blocked).toEqual({
                ok: false,
                error: "Too many requests. Try again shortly.",
                retryAfter: expect.any(Number),
            })
            if (!blocked.ok) {
                expect(blocked.retryAfter).toBeGreaterThanOrEqual(1)
            }

            // Omitted identifier resolves client IP separately from user identifiers
            expect(
                await rateLimit({ action: "unit-key", limit: 1, windowMs: 60_000 })
            ).toEqual({ ok: true })

            ;(db.user.findUnique as jest.Mock).mockResolvedValue(null)
            for (let i = 0; i < 5; i++) {
                await requestPasswordReset("nobody@example.com")
            }
            const throttled = await requestPasswordReset("nobody@example.com")
            expect(throttled).toEqual({
                success: false,
                error: "Too many requests. Try again shortly.",
            })
            expect(db.user.findUnique).toHaveBeenCalledTimes(5)
        })

        it("rejects comments exceeding 2000 characters before querying MongoDB", async () => {
            const tooLong = "a".repeat(2001)
            const res = await addComment(POST_ID, tooLong)

            expect(res).toEqual({
                success: false,
                error: "Comment must be 2000 characters or less",
            })
            expect(db.post.findUnique).not.toHaveBeenCalled()
        })

        it("rate-limits authenticated publishDueScheduledPosts triggers", async () => {
            mockSession.mockResolvedValue({ user: { id: USER_ID, role: "READER" } })
            ;(db.post.findMany as jest.Mock).mockResolvedValue([])
            ;(db.post.updateMany as jest.Mock).mockResolvedValue({ count: 0 })

            for (let i = 0; i < 10; i++) {
                const okRes = await publishDueScheduledPosts()
                expect(okRes.success).toBe(true)
            }

            const limitedRes = await publishDueScheduledPosts()
            expect(limitedRes).toEqual({
                success: false,
                error: "Too many requests. Try again shortly.",
            })
        })

        it("prevents concurrent password reset replay when token deleteMany count is 0", async () => {
            ;(db.passwordResetToken.findUnique as jest.Mock).mockResolvedValue({
                id: "tok-1",
                email: "user@example.com",
                expires: new Date(Date.now() + 60_000),
            })
            ;(db.passwordResetToken.deleteMany as jest.Mock).mockResolvedValue({ count: 0 })

            const res = await resetPassword("raw-valid-token", "NewStrongPassword1!")
            expect(res).toEqual({ success: false, error: "Invalid token" })
            expect(db.user.update).not.toHaveBeenCalled()
        })

        it("incrementViewCount restricts increments to PUBLISHED due posts", async () => {
            ;(db.post.updateMany as jest.Mock).mockResolvedValue({ count: 1 })
            const res = await incrementViewCount("live-post")

            expect(res).toEqual({ success: true })
            expect(db.post.updateMany).toHaveBeenCalledWith({
                where: {
                    slug: "live-post",
                    status: PostStatus.PUBLISHED,
                    OR: [
                        { scheduledPublishAt: null },
                        { scheduledPublishAt: { isSet: false } },
                        { scheduledPublishAt: { lte: expect.any(Date) } },
                    ],
                },
                data: { views: { increment: 1 } },
            })
        })

        it("prevents incrementViewCount slug churn from evicting auth rate limits and enforces reserved usernames + readingTime", async () => {
            // Seed an active auth lockout
            for (let i = 0; i < 5; i++) {
                await rateLimit({ action: "auth-attempt", limit: 5, windowMs: 900_000 })
            }
            const lockedBefore = await rateLimit({ action: "auth-attempt", limit: 5, windowMs: 900_000 })
            expect(lockedBefore.ok).toBe(false)

            // Churn 2,005 dummy slugs through incrementViewCount
            for (let i = 0; i < 2005; i++) {
                await incrementViewCount(`dummy-slug-${i}`)
            }

            // Auth lockout must still be active
            const lockedAfter = await rateLimit({ action: "auth-attempt", limit: 5, windowMs: 900_000 })
            expect(lockedAfter.ok).toBe(false)

            // Reserved route usernames are blocked cleanly before DB lookup
            const reservedRes = await registerUser({
                name: "Reserved User",
                email: "reserved@example.com",
                password: "ValidPassword123!",
                username: "Login",
            })
            expect(reservedRes).toEqual({ success: false, error: "This username is reserved" })
            expect(db.user.findUnique).not.toHaveBeenCalled()

            // Mixed-case valid username is lowercased on create
            ;(db.user.findUnique as jest.Mock).mockResolvedValue(null)
            ;(db.user.findFirst as jest.Mock).mockResolvedValue(null)
            ;(db.user.create as jest.Mock).mockResolvedValue({ id: USER_ID })
            const okUpperUser = await registerUser({
                name: "Alice Smith",
                email: "Alice2@Example.com",
                password: "ValidPassword123!",
                username: "Alice_Two",
            })
            expect(okUpperUser).toEqual({ success: true })
            expect(db.user.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    username: "alice_two",
                    email: "alice2@example.com",
                }),
            })

            // createPost computes readingTime and normalizes empty image -> null
            mockSession.mockResolvedValue({ user: { id: USER_ID, username: "alice" } })
            ;(db.post.create as jest.Mock).mockResolvedValue({ id: POST_ID, slug: "computed-rt" })
            const words = Array.from({ length: 400 }, () => "word").join(" ")
            await createPost({
                title: "Computed Reading Time",
                slug: "computed-rt",
                content: `<p>${words}</p>`,
                image: "",
                tagIds: [],
            })
            expect(db.post.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    readingTime: 2,
                    image: null,
                }),
            })
        })

        it("cleanupOrphanedImages rejects non-admin users before rate limit or storage calls", async () => {
            mockSession.mockResolvedValue({ user: { id: USER_ID, role: "READER" } })
            const res = await cleanupOrphanedImages()
            expect(res).toEqual({ success: false, message: "Unauthorized" })
        })
    })
})
