/** @jest-environment node */

import { PostStatus } from "@prisma/client"
import { getServerSession } from "next-auth"
import { cookies } from "next/headers"
import { revalidatePath } from "next/cache"
import { db } from "@/lib/db"

const mockPusherTrigger = jest.fn()
const mockListFiles = jest.fn()
const mockDeleteFiles = jest.fn()

jest.mock("next-auth", () => ({
    getServerSession: jest.fn(),
}))

jest.mock("next/headers", () => ({
    cookies: jest.fn(),
}))

jest.mock("next/cache", () => ({
    revalidatePath: jest.fn(),
}))

jest.mock("next/navigation", () => ({
    notFound: jest.fn(() => {
        throw new Error("NEXT_NOT_FOUND")
    }),
}))

jest.mock("@/lib/pusher", () => ({
    pusherServer: {
        trigger: (...args: unknown[]) => mockPusherTrigger(...args),
    },
    pusherClient: null,
}))

jest.mock("uploadthing/server", () => {
    class MockUTApi {
        listFiles = (...args: unknown[]) => mockListFiles(...args)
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

jest.mock("@/lib/db", () => ({
    db: {
        user: {
            findUnique: jest.fn(),
            findFirst: jest.fn(),
            findMany: jest.fn(),
            create: jest.fn(),
        },
        post: {
            findUnique: jest.fn(),
            findMany: jest.fn(),
        },
        like: {
            findFirst: jest.fn(),
            create: jest.fn(),
            delete: jest.fn(),
            count: jest.fn(),
        },
        comment: {
            findUnique: jest.fn(),
            create: jest.fn(),
        },
        commentLike: {
            findFirst: jest.fn(),
            create: jest.fn(),
            delete: jest.fn(),
            count: jest.fn(),
        },
        bookmark: {
            findUnique: jest.fn(),
        },
    },
}))

jest.mock("bcryptjs", () => ({
    hash: jest.fn(async () => "hashed-pw"),
    compare: jest.fn(async () => true),
}))

import { registerUser } from "@/lib/actions/user.actions"
import { cleanupOrphanedImages } from "@/app/actions/admin-actions"
import { likePost, addComment, likeComment } from "@/app/actions/post-interactions"
import { INTERACTION_SESSION_COOKIE } from "@/lib/interaction-session"
import { _clearRateLimits } from "@/lib/rate-limit"
import { authOptions } from "@/lib/auth"
import sitemap from "@/app/sitemap"
import { ourFileRouter } from "@/app/api/uploadthing/core"
import PostPage from "@/app/blog/[slug]/page"

const mockGetServerSession = getServerSession as jest.Mock
const mockCookies = cookies as jest.Mock

const VALID_POST_ID = "507f1f77bcf86cd799439021"
const VALID_POST_ID_2 = "507f1f77bcf86cd799439022"
const VALID_COMMENT_OTHER_ID = "507f1f77bcf86cd799439031"

describe("Security Hardening Suite", () => {
    const originalEnv = { ...process.env }

    beforeEach(() => {
        jest.clearAllMocks()
        _clearRateLimits()
        process.env.NEXTAUTH_SECRET = "test-nextauth-secret-32-chars-minimum"
        delete process.env.INTERACTION_COOKIE_SECRET
    })

    afterAll(() => {
        process.env = originalEnv
    })

    describe("VULN-001/002: Registration role & Admin orphan cleanup", () => {
        it("registers new accounts with READER role instead of ADMIN", async () => {
            ;(db.user.findUnique as jest.Mock).mockResolvedValue(null)
            ;(db.user.create as jest.Mock).mockResolvedValue({ id: "u1", role: "READER" })

            const res = await registerUser({
                name: "Reader Name",
                email: "reader@example.com",
                password: "Password123!",
                username: "reader_user",
            })

            expect(res).toEqual({ success: true })
            expect(db.user.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    email: "reader@example.com",
                    username: "reader_user",
                    role: "READER",
                }),
            })
        })

        it("blocks cleanupOrphanedImages when DB user role is no longer ADMIN", async () => {
            mockGetServerSession.mockResolvedValue({ user: { id: "u1", role: "ADMIN" } })
            ;(db.user.findUnique as jest.Mock).mockResolvedValue({ role: "READER" })

            const res = await cleanupOrphanedImages()

            expect(res).toEqual({ success: false, message: "Unauthorized" })
            expect(mockListFiles).not.toHaveBeenCalled()
            expect(mockDeleteFiles).not.toHaveBeenCalled()
        })

        it("retains images referenced by both utfs.io/f/ and *.ufs.sh/f/ during admin cleanup", async () => {
            mockGetServerSession.mockResolvedValue({ user: { id: "admin-1", role: "ADMIN" } })
            ;(db.user.findUnique as jest.Mock).mockResolvedValue({ role: "ADMIN" })
            mockListFiles.mockResolvedValue({
                files: [
                    { key: "keepLegacyKey_1" },
                    { key: "keepUfsShKey_2" },
                    { key: "keepContentUfsKey_3" },
                    { key: "orphanKey_4" },
                ],
                hasMore: false,
            })
            ;(db.user.findMany as jest.Mock).mockResolvedValue([
                { image: "https://utfs.io/f/keepLegacyKey_1" },
            ])
            ;(db.post.findMany as jest.Mock).mockResolvedValue([
                {
                    image: "https://abc123.ufs.sh/f/keepUfsShKey_2",
                    content: '<p><img src="https://xyz999.ufs.sh/f/keepContentUfsKey_3" /></p>',
                },
            ])

            const res = await cleanupOrphanedImages()

            expect(res.success).toBe(true)
            expect(res.deletedCount).toBe(1)
            expect(mockDeleteFiles).toHaveBeenCalledWith(["orphanKey_4"])
            const postWhere = (db.post.findMany as jest.Mock).mock.calls[0][0].where
            expect(postWhere.OR).toEqual(
                expect.arrayContaining([
                    { content: { contains: "utfs.io/f/" } },
                    { content: { contains: ".ufs.sh/f/" } },
                ])
            )
        })
    })

    describe("VULN-003: Server-verified interaction cookies, postId binding & redaction", () => {
        it("issues an HMAC-signed HttpOnly cookie for anonymous readers and omits sessionId/userId from Pusher", async () => {
            mockGetServerSession.mockResolvedValue(null)
            const setMock = jest.fn()
            mockCookies.mockResolvedValue({
                get: jest.fn(() => undefined),
                set: setMock,
            })
            ;(db.post.findUnique as jest.Mock).mockResolvedValue({
                id: VALID_POST_ID,
                slug: "hello",
                status: PostStatus.PUBLISHED,
                scheduledPublishAt: null,
            })
            ;(db.like.findFirst as jest.Mock).mockResolvedValue(null)
            ;(db.like.create as jest.Mock).mockResolvedValue({ id: "like-1" })
            ;(db.like.count as jest.Mock).mockResolvedValue(1)

            const res = await likePost(VALID_POST_ID)

            expect(res).toEqual({ success: true, action: "like", likesCount: 1 })
            expect(setMock).toHaveBeenCalledWith(
                INTERACTION_SESSION_COOKIE,
                expect.stringMatching(/^[0-9a-f-]+\.[0-9a-f]{64}$/),
                expect.objectContaining({
                    httpOnly: true,
                    sameSite: "lax",
                    path: "/",
                })
            )
            const storedSessionId = (db.like.create as jest.Mock).mock.calls[0][0].data.sessionId
            expect(storedSessionId).toMatch(/^anon:[0-9a-f-]+$/)
            const triggerPayload = mockPusherTrigger.mock.calls[0][2]
            expect(triggerPayload).toEqual({ action: "like", likesCount: 1 })
            expect(triggerPayload).not.toHaveProperty("sessionId")
            expect(triggerPayload).not.toHaveProperty("userId")
        })

        it("replaces forged anonymous cookies with a fresh signed cookie rather than trusting them", async () => {
            mockGetServerSession.mockResolvedValue(null)
            const setMock = jest.fn()
            const forgedId = "00000000-0000-0000-0000-000000000001"
            mockCookies.mockResolvedValue({
                get: jest.fn(() => ({ value: `${forgedId}.${"0".repeat(64)}` })),
                set: setMock,
            })
            ;(db.post.findUnique as jest.Mock).mockResolvedValue({
                id: VALID_POST_ID,
                slug: "hello",
                status: PostStatus.PUBLISHED,
                scheduledPublishAt: null,
            })
            ;(db.like.findFirst as jest.Mock).mockResolvedValue(null)
            ;(db.like.create as jest.Mock).mockResolvedValue({ id: "like-2" })
            ;(db.like.count as jest.Mock).mockResolvedValue(2)

            await likePost(VALID_POST_ID)

            expect(setMock).toHaveBeenCalled()
            const storedSessionId = (db.like.create as jest.Mock).mock.calls[0][0].data.sessionId
            expect(storedSessionId).not.toBe(`anon:${forgedId}`)
        })

        it("rejects likeComment and cross-post replies when comment.postId does not match postId", async () => {
            mockGetServerSession.mockResolvedValue({ user: { id: "user-1" } })
            ;(db.post.findUnique as jest.Mock).mockResolvedValue({
                id: VALID_POST_ID,
                slug: "hello",
                status: PostStatus.PUBLISHED,
                scheduledPublishAt: null,
            })
            ;(db.comment.findUnique as jest.Mock).mockResolvedValue({
                id: VALID_COMMENT_OTHER_ID,
                postId: "post-other-draft",
            })

            const likeCommentRes = await likeComment(VALID_COMMENT_OTHER_ID, VALID_POST_ID)
            expect(likeCommentRes).toEqual({ success: false, error: "Comment not found" })
            expect(db.commentLike.findFirst).not.toHaveBeenCalled()

            const replyRes = await addComment(VALID_POST_ID, "Reply text", VALID_COMMENT_OTHER_ID)
            expect(replyRes).toEqual({ success: false, error: "Comment not found" })
            expect(db.comment.create).not.toHaveBeenCalled()
        })

        it("omits sessionId and userId from addComment return value and new-comment Pusher event", async () => {
            mockGetServerSession.mockResolvedValue({ user: { id: "user-1" } })
            ;(db.post.findUnique as jest.Mock).mockResolvedValue({
                id: VALID_POST_ID,
                slug: "hello",
                status: PostStatus.PUBLISHED,
                scheduledPublishAt: null,
            })
            ;(db.comment.create as jest.Mock).mockResolvedValue({
                id: "c1",
                content: "Great article",
                createdAt: new Date("2026-12-03T10:00:00Z"),
                parentId: null,
                sessionId: "user:user-1",
                userId: "user-1",
                user: { name: "Alice", image: null },
            })

            const res = await addComment(VALID_POST_ID, "Great article")

            expect(res.success).toBe(true)
            expect(res.comment).not.toHaveProperty("sessionId")
            expect(res.comment).not.toHaveProperty("userId")
            expect(mockPusherTrigger).toHaveBeenCalledWith(
                `post-${VALID_POST_ID}`,
                "new-comment",
                expect.objectContaining({
                    id: "c1",
                    content: "Great article",
                    likesCount: 0,
                })
            )
            const broadcastComment = mockPusherTrigger.mock.calls[0][2]
            expect(broadcastComment).not.toHaveProperty("sessionId")
            expect(broadcastComment).not.toHaveProperty("userId")
            expect(revalidatePath).toHaveBeenCalledWith("/blog/hello")
        })

        it("PostPage omits sessionId and userId from serialized comment props passed to CommentSection", async () => {
            mockGetServerSession.mockResolvedValue({ user: { id: "viewer-1" } })
            ;(db.post.findUnique as jest.Mock).mockResolvedValue({
                id: "post-1",
                slug: "hello",
                title: "Hello",
                content: '<p>Safe</p><script>alert(1)</script><img src="x" onerror="alert(2)">',
                image: null,
                excerpt: null,
                status: PostStatus.PUBLISHED,
                scheduledPublishAt: null,
                publishedAt: new Date("2026-12-01T00:00:00Z"),
                createdAt: new Date("2026-12-01T00:00:00Z"),
                views: 10,
                authorId: "author-1",
                author: { name: "Author", image: null },
                category: null,
                tags: [],
                comments: [
                    {
                        id: "c1",
                        content: "Nice!",
                        createdAt: new Date("2026-12-02T00:00:00Z"),
                        parentId: null,
                        sessionId: "user:commenter-secret",
                        userId: "commenter-secret",
                        user: { name: "Commenter", image: null },
                        likes: [
                            { id: "l1", sessionId: "user:viewer-1", userId: "viewer-1" },
                            { id: "l2", sessionId: "anon:secret-uuid", userId: null },
                        ],
                    },
                ],
                _count: { likes: 2 },
            })
            ;(db.bookmark.findUnique as jest.Mock).mockResolvedValue(null)
            ;(db.like.findFirst as jest.Mock).mockResolvedValue({ id: "like-viewer" })

            const tree = await PostPage({ params: Promise.resolve({ slug: "hello" }) })
            const serialized = JSON.stringify(tree)

            expect(serialized).not.toContain("commenter-secret")
            expect(serialized).not.toContain("anon:secret-uuid")
            expect(serialized).not.toContain("user:viewer-1")
            expect(serialized).not.toContain('"sessionId"')
            expect(serialized).not.toContain('"userId"')
            expect(serialized).not.toContain("<script")
            expect(serialized).not.toContain("onerror")
            expect(serialized).toContain("<p>Safe</p>")
        })
    })

    describe("VULN-004/005/006: UploadThing, Sitemap, Pusher & JWT refresh", () => {
        it("UploadThing router restricts imageUploader to raster MIME types without SVG and uses file.ufsUrl", async () => {
            const route = ourFileRouter.imageUploader as unknown as {
                routerConfig: Record<string, unknown>
                middleware: (opts: { req: Request; files: unknown[]; input: unknown }) => Promise<{ userId: string }>
                onUploadComplete: (opts: {
                    metadata: { userId: string }
                    file: { ufsUrl: string; url: string }
                }) => Promise<{ url: string; ufsUrl: string }>
            }
            const routerConfig = route.routerConfig
            expect(routerConfig).toEqual({
                "image/png": { maxFileSize: "4MB", maxFileCount: 1 },
                "image/jpeg": { maxFileSize: "4MB", maxFileCount: 1 },
                "image/webp": { maxFileSize: "4MB", maxFileCount: 1 },
                "image/gif": { maxFileSize: "4MB", maxFileCount: 1 },
            })
            expect(routerConfig).not.toHaveProperty("image")
            expect(routerConfig).not.toHaveProperty("image/svg+xml")

            mockGetServerSession.mockResolvedValueOnce(null)
            await expect(
                route.middleware({ req: {} as Request, files: [], input: undefined })
            ).rejects.toThrow("Unauthorized")

            mockGetServerSession.mockResolvedValueOnce({ user: { id: "user-1" } })
            await expect(
                route.middleware({ req: {} as Request, files: [], input: undefined })
            ).resolves.toEqual({ userId: "user-1" })

            const uploaded = await route.onUploadComplete({
                metadata: { userId: "user-1" },
                file: {
                    ufsUrl: "https://app123.ufs.sh/f/rasterKey",
                    url: "https://utfs.io/f/deprecated",
                },
            })
            expect(uploaded).toEqual({
                url: "https://app123.ufs.sh/f/rasterKey",
                ufsUrl: "https://app123.ufs.sh/f/rasterKey",
            })
        })

        it("sitemap queries only PUBLISHED posts that are due", async () => {
            ;(db.post.findMany as jest.Mock).mockResolvedValue([
                { slug: "public-post", updatedAt: new Date("2026-12-01T00:00:00Z") },
            ])

            const entries = await sitemap()

            expect(db.post.findMany).toHaveBeenCalledWith({
                where: {
                    status: PostStatus.PUBLISHED,
                    OR: [
                        { scheduledPublishAt: null },
                        { scheduledPublishAt: { isSet: false } },
                        { scheduledPublishAt: { lte: expect.any(Date) } },
                    ],
                },
                select: { slug: true, updatedAt: true },
            })
            expect(entries.some((e) => e.url.endsWith("/blog/public-post"))).toBe(true)
        })

        it("lib/pusher exports null for pusherServer when env vars are missing", async () => {
            delete process.env.PUSHER_APP_ID
            delete process.env.NEXT_PUBLIC_PUSHER_KEY
            delete process.env.PUSHER_SECRET

            let unmockedPusher: typeof import("@/lib/pusher") | undefined
            jest.isolateModules(() => {
                unmockedPusher = jest.requireActual<typeof import("@/lib/pusher")>("@/lib/pusher")
            })

            expect(unmockedPusher?.pusherServer).toBeNull()
        })

        it("likePost succeeds when pusherServer is null", async () => {
            mockGetServerSession.mockResolvedValue({ user: { id: "user-null-pusher" } })
            ;(db.post.findUnique as jest.Mock).mockResolvedValue({
                id: VALID_POST_ID_2,
                slug: "null-pusher",
                status: PostStatus.PUBLISHED,
                scheduledPublishAt: null,
            })
            ;(db.like.findFirst as jest.Mock).mockResolvedValue(null)
            ;(db.like.create as jest.Mock).mockResolvedValue({ id: "l-null" })
            ;(db.like.count as jest.Mock).mockResolvedValue(1)

            let isolatedResult: Awaited<ReturnType<typeof likePost>> | undefined
            await jest.isolateModulesAsync(async () => {
                jest.doMock("@/lib/pusher", () => ({
                    pusherServer: null,
                    pusherClient: null,
                }))
                const mod = await import("@/app/actions/post-interactions")
                isolatedResult = await mod.likePost(VALID_POST_ID_2)
            })

            expect(isolatedResult).toEqual({ success: true, action: "like", likesCount: 1 })
        })

        it("jwt callback refreshes username and role from DB on trigger === 'update' and ignores client-supplied role", async () => {
            ;(db.user.findUnique as jest.Mock).mockResolvedValue({
                username: "new_username",
                role: "READER",
                name: "Updated Name",
                email: "user@example.com",
                image: null,
            })

            const updatedToken = await authOptions.callbacks!.jwt!({
                token: {
                    id: "user-1",
                    username: "old_username",
                    role: "READER",
                },
                user: undefined as never,
                account: null,
                trigger: "update",
                session: { role: "ADMIN", username: "spoofed" },
            })

            expect(db.user.findUnique).toHaveBeenCalledWith({
                where: { id: "user-1" },
                select: {
                    username: true,
                    role: true,
                    name: true,
                    email: true,
                    image: true,
                },
            })
            expect(updatedToken.username).toBe("new_username")
            expect(updatedToken.role).toBe("READER")
        })

        it("credentials authorize surfaces database errors distinct from invalid credentials", async () => {
            const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {})
            ;(db.user.findFirst as jest.Mock).mockRejectedValue(
                new Error("Server selection timeout: No available servers")
            )

            const credProvider = authOptions.providers.find(
                (p) => p.id === "credentials"
            ) as unknown as {
                options: { authorize: (c: { email: string; password: string }) => Promise<unknown> }
            }

            await expect(
                credProvider.options.authorize({
                    email: "user@example.com",
                    password: "Password123!",
                })
            ).rejects.toThrow("Database unavailable. Please try again later.")
            consoleSpy.mockRestore()
        })

        it("credentials authorize throttles brute-force login attempts after 5 tries", async () => {
            ;(db.user.findFirst as jest.Mock).mockResolvedValue(null)
            const credProvider = authOptions.providers.find(
                (p) => p.id === "credentials"
            ) as unknown as {
                options: { authorize: (c: { email: string; password: string }) => Promise<unknown> }
            }

            for (let i = 0; i < 5; i++) {
                await expect(
                    credProvider.options.authorize({
                        email: "user@example.com",
                        password: "WrongPassword1!",
                    })
                ).rejects.toThrow("Invalid credentials")
            }

            await expect(
                credProvider.options.authorize({
                    email: "user@example.com",
                    password: "WrongPassword1!",
                })
            ).rejects.toThrow("Too many requests. Try again shortly.")
            expect(db.user.findFirst).toHaveBeenCalledTimes(5)

            // Distinct account identifier should not be locked out by another user's failures
            await expect(
                credProvider.options.authorize({
                    email: "other@example.com",
                    password: "WrongPassword1!",
                })
            ).rejects.toThrow("Invalid credentials")

            // Valid password login clears the failed-attempt bucket for that identifier
            ;(db.user.findFirst as jest.Mock).mockResolvedValue({
                id: "507f1f77bcf86cd799439011",
                email: "other@example.com",
                password: "hashed-password",
                role: "READER",
                username: "otheruser",
            })
            await expect(
                credProvider.options.authorize({
                    email: "other@example.com",
                    password: "CorrectPassword1!",
                })
            ).resolves.toMatchObject({ id: "507f1f77bcf86cd799439011" })

            // After successful login cleared prior failures, fresh attempts are allowed
            ;(db.user.findFirst as jest.Mock).mockResolvedValue(null)
            for (let i = 0; i < 5; i++) {
                await expect(
                    credProvider.options.authorize({
                        email: "other@example.com",
                        password: "WrongPassword1!",
                    })
                ).rejects.toThrow("Invalid credentials")
            }
            await expect(
                credProvider.options.authorize({
                    email: "other@example.com",
                    password: "WrongPassword1!",
                })
            ).rejects.toThrow("Too many requests. Try again shortly.")
        })

        it("ignores placeholder your_* Pusher env credentials cleanly", () => {
            process.env.PUSHER_APP_ID = "your_app_id"
            process.env.NEXT_PUBLIC_PUSHER_KEY = "your_pusher_key"
            process.env.PUSHER_SECRET = "your_secret"

            let unmockedPusher: typeof import("@/lib/pusher") | undefined
            jest.isolateModules(() => {
                unmockedPusher = jest.requireActual<typeof import("@/lib/pusher")>("@/lib/pusher")
            })

            expect(unmockedPusher?.pusherServer).toBeNull()
        })
    })
})
