import { PostStatus } from "@prisma/client"
import {
    schedulePost,
    unschedulePost,
    publishDueScheduledPosts,
} from "@/app/actions/post-scheduling"
import {
    toggleBookmark,
    likePost,
    addComment,
    likeComment,
} from "@/app/actions/post-interactions"
import { db } from "@/lib/db"
import { getServerSession } from "next-auth"
import { revalidatePath } from "next/cache"
import { pusherServer } from "@/lib/pusher"

jest.mock("next-auth", () => ({
    getServerSession: jest.fn(),
}))

jest.mock("@/lib/auth", () => ({
    authOptions: {},
}))

jest.mock("next/cache", () => ({
    revalidatePath: jest.fn(),
}))

jest.mock("@/lib/pusher", () => ({
    pusherServer: {
        trigger: jest.fn(),
    },
}))

jest.mock("@/lib/db", () => ({
    db: {
        post: {
            findUnique: jest.fn(),
            findMany: jest.fn(),
            update: jest.fn(),
            updateMany: jest.fn(),
        },
        user: {
            findUnique: jest.fn(),
        },
        bookmark: {
            findUnique: jest.fn(),
            create: jest.fn(),
            delete: jest.fn(),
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
    },
}))

const mockSession = getServerSession as jest.Mock
const mockRevalidatePath = revalidatePath as jest.Mock
const mockPusherTrigger = pusherServer!.trigger as jest.Mock
const mockPostFindUnique = db.post.findUnique as jest.Mock
const mockPostFindMany = db.post.findMany as jest.Mock
const mockPostUpdate = db.post.update as jest.Mock
const mockPostUpdateMany = db.post.updateMany as jest.Mock
const mockLikeFindFirst = db.like.findFirst as jest.Mock
const mockLikeCount = db.like.count as jest.Mock
const mockCommentFindUnique = db.comment.findUnique as jest.Mock
const mockCommentCreate = db.comment.create as jest.Mock
const mockCommentLikeFindFirst = db.commentLike.findFirst as jest.Mock
const mockCommentLikeCount = db.commentLike.count as jest.Mock
const mockBookmarkFindUnique = db.bookmark.findUnique as jest.Mock

const AUTHOR_ID = "507f1f77bcf86cd799439011"
const OTHER_USER_ID = "507f1f77bcf86cd799439012"
const POST_ID = "507f1f77bcf86cd799439021"

describe("Post Scheduling & Visibility Rules", () => {
    const originalCronSecret = process.env.CRON_SECRET

    beforeEach(() => {
        jest.clearAllMocks()
        delete process.env.CRON_SECRET
    })

    afterAll(() => {
        if (originalCronSecret === undefined) {
            delete process.env.CRON_SECRET
        } else {
            process.env.CRON_SECRET = originalCronSecret
        }
    })

    describe("schedulePost", () => {
        it("rejects unauthenticated callers", async () => {
            mockSession.mockResolvedValue(null)
            const future = new Date(Date.now() + 3_600_000)

            const result = await schedulePost(POST_ID, future)

            expect(result).toEqual({ success: false, error: "Unauthorized" })
            expect(mockPostFindUnique).not.toHaveBeenCalled()
            expect(mockPostUpdate).not.toHaveBeenCalled()
        })

        it("rejects invalid or non-future timestamps", async () => {
            mockSession.mockResolvedValue({ user: { id: AUTHOR_ID, username: "alice" } })

            const invalidResult = await schedulePost(POST_ID, "not-a-date")
            expect(invalidResult).toEqual({
                success: false,
                error: "Invalid scheduled publish timestamp",
            })

            const pastResult = await schedulePost(POST_ID, new Date(Date.now() - 60_000))
            expect(pastResult).toEqual({
                success: false,
                error: "Scheduled publish time must be in the future",
            })
            expect(mockPostUpdate).not.toHaveBeenCalled()
        })

        it("rejects non-owners (IDOR guard)", async () => {
            mockSession.mockResolvedValue({ user: { id: OTHER_USER_ID, username: "bob" } })
            mockPostFindUnique.mockResolvedValue({
                id: POST_ID,
                slug: "draft-post",
                status: PostStatus.DRAFT,
                authorId: AUTHOR_ID,
            })

            const result = await schedulePost(POST_ID, new Date(Date.now() + 3_600_000))

            expect(result).toEqual({ success: false, error: "Forbidden" })
            expect(mockPostUpdate).not.toHaveBeenCalled()
        })

        it("schedules an owned post as SCHEDULED with publishedAt cleared so drafts stay hidden", async () => {
            const future = new Date(Date.now() + 3_600_000)
            mockSession.mockResolvedValue({ user: { id: AUTHOR_ID, username: "alice" } })
            mockPostFindUnique.mockResolvedValue({
                id: POST_ID,
                slug: "future-post",
                status: PostStatus.DRAFT,
                authorId: AUTHOR_ID,
            })
            mockPostUpdate.mockResolvedValue({
                id: POST_ID,
                slug: "future-post",
                status: PostStatus.SCHEDULED,
                publishedAt: null,
                scheduledPublishAt: future,
            })

            const result = await schedulePost(POST_ID, future.toISOString())

            expect(result).toEqual({
                success: true,
                post: {
                    id: POST_ID,
                    slug: "future-post",
                    status: PostStatus.SCHEDULED,
                    publishedAt: null,
                    scheduledPublishAt: future,
                },
            })
            expect(mockPostUpdate).toHaveBeenCalledWith({
                where: { id: POST_ID },
                data: {
                    status: PostStatus.SCHEDULED,
                    scheduledPublishAt: future,
                    publishedAt: null,
                },
                select: {
                    id: true,
                    slug: true,
                    status: true,
                    publishedAt: true,
                    scheduledPublishAt: true,
                },
            })
            expect(mockRevalidatePath).toHaveBeenCalledWith("/")
            expect(mockRevalidatePath).toHaveBeenCalledWith("/blog")
            expect(mockRevalidatePath).toHaveBeenCalledWith("/blog/future-post")
            expect(mockRevalidatePath).toHaveBeenCalledWith("/alice")
        })

        it("handles invalid ObjectId errors (P2023)", async () => {
            mockSession.mockResolvedValue({ user: { id: AUTHOR_ID } })
            mockPostFindUnique.mockRejectedValue({ code: "P2023" })

            const result = await schedulePost("bad-id", new Date(Date.now() + 3_600_000))

            expect(result).toEqual({ success: false, error: "Post not found" })
        })
    })

    describe("unschedulePost", () => {
        it("reverts a SCHEDULED post back to DRAFT and clears scheduledPublishAt", async () => {
            mockSession.mockResolvedValue({ user: { id: AUTHOR_ID, username: "alice" } })
            mockPostFindUnique.mockResolvedValue({
                id: POST_ID,
                slug: "future-post",
                status: PostStatus.SCHEDULED,
                authorId: AUTHOR_ID,
            })
            mockPostUpdate.mockResolvedValue({
                id: POST_ID,
                slug: "future-post",
                status: PostStatus.DRAFT,
                publishedAt: null,
                scheduledPublishAt: null,
            })

            const result = await unschedulePost(POST_ID)

            expect(result).toEqual({
                success: true,
                post: {
                    id: POST_ID,
                    slug: "future-post",
                    status: PostStatus.DRAFT,
                    publishedAt: null,
                    scheduledPublishAt: null,
                },
            })
            expect(mockPostUpdate).toHaveBeenCalledWith({
                where: { id: POST_ID },
                data: {
                    status: PostStatus.DRAFT,
                    scheduledPublishAt: null,
                    publishedAt: null,
                },
                select: {
                    id: true,
                    slug: true,
                    status: true,
                    publishedAt: true,
                    scheduledPublishAt: true,
                },
            })
        })

        it("does not demote already PUBLISHED posts", async () => {
            mockSession.mockResolvedValue({ user: { id: AUTHOR_ID } })
            mockPostFindUnique.mockResolvedValue({
                id: POST_ID,
                slug: "live-post",
                status: PostStatus.PUBLISHED,
                authorId: AUTHOR_ID,
            })

            const result = await unschedulePost(POST_ID)

            expect(result).toEqual({ success: false, error: "Post is not scheduled" })
            expect(mockPostUpdate).not.toHaveBeenCalled()
        })
    })

    describe("publishDueScheduledPosts", () => {
        it("rejects unauthenticated requests without valid CRON_SECRET", async () => {
            process.env.CRON_SECRET = "super-secret-token"
            mockSession.mockResolvedValue(null)

            const noSecret = await publishDueScheduledPosts()
            const wrongSecret = await publishDueScheduledPosts("wrong-token")

            expect(noSecret).toEqual({ success: false, error: "Unauthorized" })
            expect(wrongSecret).toEqual({ success: false, error: "Unauthorized" })
            expect(mockPostFindMany).not.toHaveBeenCalled()
            expect(mockPostUpdateMany).not.toHaveBeenCalled()
        })

        it("only promotes SCHEDULED posts whose scheduledPublishAt <= now (never DRAFT posts)", async () => {
            process.env.CRON_SECRET = "super-secret-token"
            mockPostFindMany.mockResolvedValue([
                { id: POST_ID, slug: "due-post", author: { username: "alice" } },
            ])
            mockPostUpdateMany.mockResolvedValue({ count: 1 })

            const result = await publishDueScheduledPosts("super-secret-token")

            expect(result).toEqual({
                success: true,
                publishedCount: 1,
                slugs: ["due-post"],
            })

            const findWhere = mockPostFindMany.mock.calls[0][0].where
            expect(findWhere.status).toBe(PostStatus.SCHEDULED)
            expect(findWhere.scheduledPublishAt.lte).toBeInstanceOf(Date)
            expect(findWhere.authorId).toBeUndefined()

            const updateArgs = mockPostUpdateMany.mock.calls[0][0]
            expect(updateArgs.where.status).toBe(PostStatus.SCHEDULED)
            expect(updateArgs.data.status).toBe(PostStatus.PUBLISHED)
            expect(updateArgs.data.scheduledPublishAt).toBeNull()
            expect(updateArgs.data.publishedAt).toBeInstanceOf(Date)
            expect(mockRevalidatePath).toHaveBeenCalledWith("/blog/due-post")
            expect(mockRevalidatePath).toHaveBeenCalledWith("/alice")
        })

        it("scopes non-admin authenticated callers to their own authorId", async () => {
            mockSession.mockResolvedValue({
                user: { id: AUTHOR_ID, role: "USER", username: "alice" },
            })
            mockPostFindMany.mockResolvedValue([])

            const result = await publishDueScheduledPosts()

            expect(result).toEqual({
                success: true,
                publishedCount: 0,
                slugs: [],
            })
            expect(mockPostFindMany.mock.calls[0][0].where).toMatchObject({
                status: PostStatus.SCHEDULED,
                authorId: AUTHOR_ID,
            })
            expect(mockPostUpdateMany).not.toHaveBeenCalled()
        })

        it("allows ADMIN callers to publish all due SCHEDULED posts across authors", async () => {
            mockSession.mockResolvedValue({
                user: { id: AUTHOR_ID, role: "ADMIN", username: "admin" },
            })
            ;(db.user.findUnique as jest.Mock).mockResolvedValue({ role: "ADMIN" })
            mockPostFindMany.mockResolvedValue([
                { id: POST_ID, slug: "admin-due-post", author: { username: "bob" } },
            ])
            mockPostUpdateMany.mockResolvedValue({ count: 1 })

            const result = await publishDueScheduledPosts()

            expect(result).toEqual({
                success: true,
                publishedCount: 1,
                slugs: ["admin-due-post"],
            })
            expect(mockPostFindMany.mock.calls[0][0].where.authorId).toBeUndefined()
            expect(mockRevalidatePath).toHaveBeenCalledWith("/bob")
        })
    })

    describe("interaction guards preserve DRAFT and SCHEDULED privacy", () => {
        it("rejects toggleBookmark on SCHEDULED or future-dated posts", async () => {
            mockSession.mockResolvedValue({ user: { id: OTHER_USER_ID } })

            mockPostFindUnique.mockResolvedValueOnce({
                id: POST_ID,
                slug: "scheduled-post",
                status: PostStatus.SCHEDULED,
                scheduledPublishAt: new Date(Date.now() + 60_000),
            })
            const scheduledRes = await toggleBookmark(POST_ID)
            expect(scheduledRes).toEqual({
                success: false,
                error: "Post not found or unavailable",
            })

            mockPostFindUnique.mockResolvedValueOnce({
                id: POST_ID,
                slug: "future-published",
                status: PostStatus.PUBLISHED,
                scheduledPublishAt: new Date(Date.now() + 60_000),
            })
            const futureRes = await toggleBookmark(POST_ID)
            expect(futureRes).toEqual({
                success: false,
                error: "Post not found or unavailable",
            })
            expect(mockBookmarkFindUnique).not.toHaveBeenCalled()
        })

        it("rejects likePost, addComment, and likeComment on DRAFT and SCHEDULED posts", async () => {
            mockSession.mockResolvedValue({ user: { id: OTHER_USER_ID } })
            mockPostFindUnique.mockResolvedValue({
                id: POST_ID,
                slug: "hidden-post",
                status: PostStatus.DRAFT,
                scheduledPublishAt: null,
            })

            const likeRes = await likePost(POST_ID)
            expect(likeRes).toEqual({ success: false, error: "Post not found or unavailable" })

            const commentRes = await addComment(POST_ID, "Nice!")
            expect(commentRes).toEqual({ success: false, error: "Post not found or unavailable" })

            const commentLikeRes = await likeComment("comment-1", POST_ID)
            expect(commentLikeRes).toEqual({
                success: false,
                error: "Post not found or unavailable",
            })

            expect(mockLikeFindFirst).not.toHaveBeenCalled()
            expect(mockCommentCreate).not.toHaveBeenCalled()
            expect(mockCommentLikeFindFirst).not.toHaveBeenCalled()
            expect(mockPusherTrigger).not.toHaveBeenCalled()
        })

        it("allows likePost when post is PUBLISHED and due without leaking sessionId", async () => {
            mockSession.mockResolvedValue({ user: { id: OTHER_USER_ID } })
            mockPostFindUnique.mockResolvedValue({
                id: POST_ID,
                slug: "live-post",
                status: PostStatus.PUBLISHED,
                scheduledPublishAt: new Date(Date.now() - 60_000),
            })
            mockLikeFindFirst.mockResolvedValue({ id: "like-1" })
            mockLikeCount.mockResolvedValue(4)

            const result = await likePost(POST_ID)

            expect(result).toEqual({ success: true, action: "unlike", likesCount: 4 })
            expect(mockLikeFindFirst).toHaveBeenCalledWith({
                where: { postId: POST_ID, sessionId: `user:${OTHER_USER_ID}` },
            })
            expect(mockPusherTrigger).toHaveBeenCalledWith(`post-${POST_ID}`, "like-update", {
                action: "unlike",
                likesCount: 4,
            })
        })
    })
})
