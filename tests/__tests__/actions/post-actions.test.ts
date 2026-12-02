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
            id: "post-1",
            authorId: AUTHOR_ID,
            status: PostStatus.PUBLISHED,
            publishedAt: new Date("2026-12-01T10:00:00Z"),
        })
        mockPostUpdate.mockResolvedValue({ id: "post-1", slug: "post-slug" })

        const resSchedule = await updatePost("post-1", {
            status: PostStatus.SCHEDULED,
            scheduledPublishAt: future,
        })
        expect(resSchedule.success).toBe(true)
        expect(mockPostUpdate).toHaveBeenCalledWith({
            where: { id: "post-1" },
            data: expect.objectContaining({
                status: PostStatus.SCHEDULED,
                publishedAt: null,
                scheduledPublishAt: future,
            }),
        })

        mockPostUpdate.mockClear()
        const resDraft = await updatePost("post-1", { status: PostStatus.DRAFT })
        expect(resDraft.success).toBe(true)
        expect(mockPostUpdate).toHaveBeenCalledWith({
            where: { id: "post-1" },
            data: expect.objectContaining({
                status: PostStatus.DRAFT,
                publishedAt: null,
                scheduledPublishAt: null,
            }),
        })
    })
})
