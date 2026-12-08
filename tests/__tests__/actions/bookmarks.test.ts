import { toggleBookmark } from "@/app/actions/post-interactions"
import { deletePost } from "@/lib/actions/post.actions"
import { db } from "@/lib/db"
import { getServerSession } from "next-auth"
import { revalidatePath } from "next/cache"

jest.mock("next-auth", () => ({
    getServerSession: jest.fn(),
}))

jest.mock("next/cache", () => ({
    revalidatePath: jest.fn(),
}))

jest.mock("@/lib/auth", () => ({
    authOptions: {},
}))

jest.mock("@/lib/pusher", () => ({
    pusherServer: { trigger: jest.fn() },
}))

jest.mock("@/lib/db", () => ({
    db: {
        post: {
            findUnique: jest.fn(),
            delete: jest.fn(),
        },
        bookmark: {
            deleteMany: jest.fn(),
            create: jest.fn(),
        },
        comment: {
            findMany: jest.fn(),
            deleteMany: jest.fn(),
        },
        commentLike: {
            deleteMany: jest.fn(),
        },
        like: {
            deleteMany: jest.fn(),
        },
    },
}))

const VALID_POST_ID = "507f1f77bcf86cd799439021"

describe("Bookmark Server Actions", () => {
    beforeEach(() => {
        jest.clearAllMocks()
    })

    describe("toggleBookmark", () => {
        it("rejects unauthenticated requests without touching the database", async () => {
            ;(getServerSession as jest.Mock).mockResolvedValue(null)

            const res = await toggleBookmark("post-1")

            expect(res).toEqual({ success: false, error: "Unauthorized" })
            expect(db.post.findUnique).not.toHaveBeenCalled()
            expect(db.bookmark.create).not.toHaveBeenCalled()
        })

        it("rejects empty postId input", async () => {
            ;(getServerSession as jest.Mock).mockResolvedValue({
                user: { id: "user-1", username: "janedoe" },
            })

            const res = await toggleBookmark("   ")

            expect(res.success).toBe(false)
            expect(db.post.findUnique).not.toHaveBeenCalled()
        })

        it("rejects missing or non-PUBLISHED posts", async () => {
            ;(getServerSession as jest.Mock).mockResolvedValue({
                user: { id: "user-1", username: "janedoe" },
            })
            ;(db.post.findUnique as jest.Mock).mockResolvedValue({
                id: VALID_POST_ID,
                slug: "draft-post",
                status: "DRAFT",
            })

            const res = await toggleBookmark(VALID_POST_ID)

            expect(res).toEqual({
                success: false,
                error: "Post not found or unavailable",
            })
            expect(db.bookmark.deleteMany).not.toHaveBeenCalled()
            expect(db.bookmark.create).not.toHaveBeenCalled()
        })

        it("creates a bookmark when none exists and returns saved", async () => {
            ;(getServerSession as jest.Mock).mockResolvedValue({
                user: { id: "user-1", username: "janedoe" },
            })
            ;(db.post.findUnique as jest.Mock).mockResolvedValue({
                id: VALID_POST_ID,
                slug: "hello-world",
                status: "PUBLISHED",
            })
            ;(db.bookmark.deleteMany as jest.Mock).mockResolvedValue({ count: 0 })
            ;(db.bookmark.create as jest.Mock).mockResolvedValue({ id: "bm-1" })

            const res = await toggleBookmark(VALID_POST_ID)

            expect(db.bookmark.deleteMany).toHaveBeenCalledWith({
                where: { userId: "user-1", postId: VALID_POST_ID },
            })
            expect(db.bookmark.create).toHaveBeenCalledWith({
                data: { userId: "user-1", postId: VALID_POST_ID },
            })
            expect(revalidatePath).toHaveBeenCalledWith("/blog/hello-world")
            expect(revalidatePath).toHaveBeenCalledWith("/janedoe")
            expect(res).toEqual({ success: true, action: "saved" })
        })

        it("removes an existing bookmark and returns removed", async () => {
            ;(getServerSession as jest.Mock).mockResolvedValue({
                user: { id: "user-1", username: "janedoe" },
            })
            ;(db.post.findUnique as jest.Mock).mockResolvedValue({
                id: VALID_POST_ID,
                slug: "hello-world",
                status: "PUBLISHED",
            })
            ;(db.bookmark.deleteMany as jest.Mock).mockResolvedValue({ count: 1 })

            const res = await toggleBookmark(VALID_POST_ID)

            expect(db.bookmark.deleteMany).toHaveBeenCalledWith({
                where: { userId: "user-1", postId: VALID_POST_ID },
            })
            expect(db.bookmark.create).not.toHaveBeenCalled()
            expect(revalidatePath).toHaveBeenCalledWith("/blog/hello-world")
            expect(revalidatePath).toHaveBeenCalledWith("/janedoe")
            expect(res).toEqual({ success: true, action: "removed" })
        })

        it("handles concurrent P2002 unique-constraint races gracefully as saved", async () => {
            ;(getServerSession as jest.Mock).mockResolvedValue({
                user: { id: "user-1", username: "janedoe" },
            })
            ;(db.post.findUnique as jest.Mock).mockResolvedValue({
                id: VALID_POST_ID,
                slug: "hello-world",
                status: "PUBLISHED",
            })
            ;(db.bookmark.deleteMany as jest.Mock).mockResolvedValue({ count: 0 })
            ;(db.bookmark.create as jest.Mock).mockRejectedValue({ code: "P2002" })

            const res = await toggleBookmark(VALID_POST_ID)

            expect(res).toEqual({ success: true, action: "saved" })
        })

        it("returns Post not found or unavailable on malformed ObjectId (P2023)", async () => {
            ;(getServerSession as jest.Mock).mockResolvedValue({
                user: { id: "user-1", username: "janedoe" },
            })
            ;(db.post.findUnique as jest.Mock).mockRejectedValue({ code: "P2023" })

            const res = await toggleBookmark("invalid-id")

            expect(res).toEqual({
                success: false,
                error: "Post not found or unavailable",
            })
        })

        it("rethrows non-P2002 create errors to the top-level handler", async () => {
            const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {})
            ;(getServerSession as jest.Mock).mockResolvedValue({
                user: { id: "user-1", username: "janedoe" },
            })
            ;(db.post.findUnique as jest.Mock).mockResolvedValue({
                id: VALID_POST_ID,
                slug: "hello-world",
                status: "PUBLISHED",
            })
            ;(db.bookmark.deleteMany as jest.Mock).mockResolvedValue({ count: 0 })
            ;(db.bookmark.create as jest.Mock).mockRejectedValue(new Error("Write error"))

            const res = await toggleBookmark(VALID_POST_ID)
            consoleSpy.mockRestore()

            expect(res).toEqual({ success: false, error: "Failed to toggle bookmark" })
        })

        it("returns failure on unexpected database errors", async () => {
            const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {})
            ;(getServerSession as jest.Mock).mockResolvedValue({
                user: { id: "user-1", username: "janedoe" },
            })
            ;(db.post.findUnique as jest.Mock).mockRejectedValue(new Error("DB down"))

            const res = await toggleBookmark(VALID_POST_ID)
            consoleSpy.mockRestore()

            expect(res).toEqual({ success: false, error: "Failed to toggle bookmark" })
        })
    })

    describe("deletePost bookmark cleanup", () => {
        it("deletes bookmarks referencing the post before deleting the post", async () => {
            ;(getServerSession as jest.Mock).mockResolvedValue({
                user: { id: "author-1", username: "janedoe" },
            })
            ;(db.post.findUnique as jest.Mock).mockResolvedValue({
                id: VALID_POST_ID,
                authorId: "author-1",
            })
            ;(db.comment.findMany as jest.Mock).mockResolvedValue([])

            const res = await deletePost(VALID_POST_ID)

            expect(res).toEqual({ success: true })
            expect(db.bookmark.deleteMany).toHaveBeenCalledWith({
                where: { postId: VALID_POST_ID },
            })
            expect(db.post.delete).toHaveBeenCalledWith({
                where: { id: VALID_POST_ID },
            })
        })
    })
})
