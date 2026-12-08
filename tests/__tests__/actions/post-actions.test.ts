import { PostStatus } from "@prisma/client"
import { createPost, updatePost } from "@/lib/actions/post.actions"
import { db } from "@/lib/db"
import { getServerSession } from "next-auth"
import { revalidatePath } from "next/cache"

jest.mock("next-auth", () => ({
    getServerSession: jest.fn(),
}))

jest.mock("@/lib/auth", () => ({
    authOptions: {},
}))

jest.mock("next/cache", () => ({
    revalidatePath: jest.fn(),
}))

jest.mock("@/lib/db", () => ({
    db: {
        post: {
            create: jest.fn(),
            findUnique: jest.fn(),
            update: jest.fn(),
        },
    },
}))

const mockSession = getServerSession as jest.Mock
const mockPostCreate = db.post.create as jest.Mock
const mockPostFindUnique = db.post.findUnique as jest.Mock
const mockPostUpdate = db.post.update as jest.Mock
const mockRevalidatePath = revalidatePath as jest.Mock

const AUTHOR_ID = "507f1f77bcf86cd799439011"
const POST_ID = "507f1f77bcf86cd799439021"

describe("Post Actions Scheduling Integration", () => {
    beforeEach(() => {
        jest.clearAllMocks()
    })

    it("createPost saves SCHEDULED post with scheduledPublishAt and publishedAt: null", async () => {
        const future = new Date(Date.now() + 3_600_000)
        mockSession.mockResolvedValue({ user: { id: AUTHOR_ID, username: "alice" } })
        mockPostCreate.mockResolvedValue({
            id: "post-1",
            slug: "scheduled-article",
            status: PostStatus.SCHEDULED,
            publishedAt: null,
            scheduledPublishAt: future,
        })

        const res = await createPost({
            title: "Scheduled Article",
            slug: "scheduled-article",
            content: "Body content for scheduled article",
            authorId: AUTHOR_ID,
            tagIds: [],
            status: PostStatus.SCHEDULED,
            scheduledPublishAt: future.toISOString(),
        })

        expect(res.success).toBe(true)
        expect(mockPostCreate).toHaveBeenCalledWith({
            data: expect.objectContaining({
                status: PostStatus.SCHEDULED,
                publishedAt: null,
                scheduledPublishAt: future,
            }),
        })
        expect(mockRevalidatePath).toHaveBeenCalledWith("/alice")
        expect(mockRevalidatePath).toHaveBeenCalledWith("/alice/posts")
    })

    it("createPost rejects SCHEDULED posts missing or past scheduledPublishAt", async () => {
        mockSession.mockResolvedValue({ user: { id: AUTHOR_ID, username: "alice" } })

        const missingRes = await createPost({
            title: "Missing Time",
            slug: "missing-time",
            content: "Body content here",
            authorId: AUTHOR_ID,
            tagIds: [],
            status: PostStatus.SCHEDULED,
        })
        expect(missingRes).toEqual({
            success: false,
            error: "Scheduled publish time is required",
        })

        const pastRes = await createPost({
            title: "Past Time",
            slug: "past-time",
            content: "Body content here",
            authorId: AUTHOR_ID,
            tagIds: [],
            status: PostStatus.SCHEDULED,
            scheduledPublishAt: new Date(Date.now() - 60_000),
        })
        expect(pastRes).toEqual({
            success: false,
            error: "Scheduled publish time must be in the future",
        })
        expect(mockPostCreate).not.toHaveBeenCalled()
    })

    it("updatePost clears publishedAt when switching to SCHEDULED and clears scheduledPublishAt on DRAFT/PUBLISHED", async () => {
        const future = new Date(Date.now() + 3_600_000)
        mockSession.mockResolvedValue({ user: { id: AUTHOR_ID, username: "alice" } })
        mockPostFindUnique.mockResolvedValue({
            id: POST_ID,
            authorId: AUTHOR_ID,
            status: PostStatus.PUBLISHED,
            publishedAt: new Date("2026-12-01T10:00:00Z"),
        })
        mockPostUpdate.mockResolvedValue({ id: POST_ID, slug: "post-slug" })

        const resSchedule = await updatePost(POST_ID, {
            status: PostStatus.SCHEDULED,
            scheduledPublishAt: future,
        })
        expect(resSchedule.success).toBe(true)
        expect(mockPostUpdate).toHaveBeenCalledWith({
            where: { id: POST_ID },
            data: expect.objectContaining({
                status: PostStatus.SCHEDULED,
                publishedAt: null,
                scheduledPublishAt: future,
            }),
        })

        mockPostUpdate.mockClear()
        const resDraft = await updatePost(POST_ID, { status: PostStatus.DRAFT })
        expect(resDraft.success).toBe(true)
        expect(mockPostUpdate).toHaveBeenCalledWith({
            where: { id: POST_ID },
            data: expect.objectContaining({
                status: PostStatus.DRAFT,
                publishedAt: null,
                scheduledPublishAt: null,
            }),
        })
    })

    it("createPost derives authorId from session.user.id and sanitizes XSS in content", async () => {
        mockSession.mockResolvedValue({ user: { id: AUTHOR_ID, username: "alice" } })
        mockPostCreate.mockResolvedValue({ id: "post-2", slug: "safe-post" })

        const res = await createPost({
            title: "Safe Post",
            slug: "safe-post",
            content:
                '<p>Hello <strong>world</strong></p><script>alert(1)</script><img src="x" onerror="alert(2)"><a href="javascript:alert(3)">bad</a><a href="https://example.com" target="_blank">good</a>',
            authorId: "507f1f77bcf86cd799439999",
            tagIds: [],
        })

        expect(res.success).toBe(true)
        const createdData = mockPostCreate.mock.calls[0][0].data
        expect(createdData.authorId).toBe(AUTHOR_ID)
        expect(createdData.content).toContain("<p>Hello <strong>world</strong></p>")
        expect(createdData.content).not.toContain("<script")
        expect(createdData.content).not.toContain("alert(1)")
        expect(createdData.content).not.toContain("onerror")
        expect(createdData.content).not.toContain("javascript:")
        expect(createdData.content).toContain('href="https://example.com"')
        expect(createdData.content).toContain('rel="noopener noreferrer"')
    })

    it("updatePost allowlists editable fields, ignores mass-assignment keys, and sanitizes content", async () => {
        mockSession.mockResolvedValue({ user: { id: AUTHOR_ID, username: "alice" } })
        mockPostFindUnique.mockResolvedValue({
            id: POST_ID,
            authorId: AUTHOR_ID,
            status: PostStatus.DRAFT,
            publishedAt: null,
        })
        mockPostUpdate.mockResolvedValue({ id: POST_ID, slug: "updated-post" })

        const res = await updatePost(POST_ID, {
            title: "Updated Post",
            content: '<h2>Heading</h2><iframe src="https://evil.test"></iframe><p onclick="xss()">Body</p>',
            authorId: "507f1f77bcf86cd799439999",
            views: 99999,
            publishedAt: new Date("2020-01-01T00:00:00Z"),
        } as unknown as Parameters<typeof updatePost>[1])

        expect(res.success).toBe(true)
        const updatedData = mockPostUpdate.mock.calls[0][0].data
        expect(updatedData).not.toHaveProperty("authorId")
        expect(updatedData).not.toHaveProperty("views")
        expect(updatedData).not.toHaveProperty("publishedAt")
        expect(updatedData.content).toContain("<h2>Heading</h2>")
        expect(updatedData.content).toContain("<p>Body</p>")
        expect(updatedData.content).not.toContain("<iframe")
        expect(updatedData.content).not.toContain("onclick")
    })
})
