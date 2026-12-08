import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import CommentSection from "@/components/blog/CommentSection"
import { addComment, likeComment } from "@/app/actions/post-interactions"
import toast from "react-hot-toast"

jest.mock("react-hot-toast", () => {
    const toastMock = {
        success: jest.fn(),
        error: jest.fn(),
    }
    return {
        __esModule: true,
        default: toastMock,
        toast: toastMock,
    }
})

jest.mock("@/lib/pusher", () => ({
    pusherClient: null,
}))

jest.mock("@/app/actions/post-interactions", () => ({
    addComment: jest.fn(),
    likeComment: jest.fn(),
}))

const mockAddComment = addComment as jest.Mock
const mockLikeComment = likeComment as jest.Mock

describe("CommentSection Component", () => {
    beforeEach(() => {
        jest.clearAllMocks()
    })

    it("submits comments without client sessionId even when pusherClient is null", async () => {
        mockAddComment.mockResolvedValue({
            success: true,
            comment: {
                id: "c-new",
                content: "Server verified comment",
                createdAt: new Date().toISOString(),
                parentId: null,
                user: { name: "Reader", image: null },
                likesCount: 0,
                isLiked: false,
                replies: [],
            },
        })

        render(<CommentSection postId="post-1" initialComments={[]} />)

        fireEvent.change(screen.getByPlaceholderText("Share your thoughts..."), {
            target: { value: "Server verified comment" },
        })
        fireEvent.click(screen.getByRole("button", { name: "Post Comment" }))

        await waitFor(() => {
            expect(mockAddComment).toHaveBeenCalledWith("post-1", "Server verified comment")
        })
        expect(screen.getByText("Server verified comment")).toBeInTheDocument()
    })

    it("toggles comment likes optimistically and calls likeComment(commentId, postId)", async () => {
        mockLikeComment.mockResolvedValue({
            success: true,
            action: "like",
            likesCount: 3,
        })

        render(
            <CommentSection
                postId="post-1"
                initialComments={[
                    {
                        id: "comment-1",
                        content: "Existing thought",
                        createdAt: new Date().toISOString(),
                        user: { name: "Alice", image: null },
                        likesCount: 2,
                        isLiked: false,
                        replies: [],
                    },
                ]}
            />
        )

        const likeButton = screen.getByRole("button", { name: /like comment \(2\)/i })
        fireEvent.click(likeButton)

        await waitFor(() => {
            expect(mockLikeComment).toHaveBeenCalledWith("comment-1", "post-1")
        })
        expect(screen.getByRole("button", { name: /unlike comment \(3\)/i })).toBeInTheDocument()
    })

    it("surfaces toast errors when addComment or likeComment fails instead of failing silently", async () => {
        mockAddComment.mockResolvedValue({
            success: false,
            error: "Too many requests. Try again shortly.",
        })
        mockLikeComment.mockResolvedValue({
            success: false,
            error: "Comment not found",
        })

        render(
            <CommentSection
                postId="post-1"
                initialComments={[
                    {
                        id: "comment-1",
                        content: "Existing thought",
                        createdAt: new Date().toISOString(),
                        user: { name: "Alice", image: null },
                        likesCount: 2,
                        isLiked: false,
                        replies: [],
                    },
                ]}
            />
        )

        fireEvent.change(screen.getByLabelText("Write a comment"), {
            target: { value: "Rate limited comment" },
        })
        fireEvent.click(screen.getByRole("button", { name: "Post Comment" }))

        await waitFor(() => {
            expect(toast.error).toHaveBeenCalledWith("Too many requests. Try again shortly.")
        })

        fireEvent.click(screen.getByRole("button", { name: /like comment \(2\)/i }))

        await waitFor(() => {
            expect(toast.error).toHaveBeenCalledWith("Comment not found")
        })
    })

    it("counts nested replies recursively and renders multi-level threads without throwing", () => {
        const now = new Date().toISOString()
        render(
            <CommentSection
                postId="post-1"
                initialComments={[
                    {
                        id: "c-1",
                        content: "Top level",
                        createdAt: now,
                        user: { name: "Alice", image: null },
                        likesCount: 0,
                        replies: [
                            {
                                id: "c-2",
                                content: "Level 1 reply",
                                createdAt: now,
                                parentId: "c-1",
                                user: { name: "Bob", image: null },
                                likesCount: 0,
                                replies: [
                                    {
                                        id: "c-3",
                                        content: "Level 2 grandchild",
                                        createdAt: now,
                                        parentId: "c-2",
                                        user: { name: "Cara", image: null },
                                        likesCount: 0,
                                        replies: [],
                                    },
                                ],
                            },
                        ],
                    },
                ]}
            />
        )

        expect(screen.getByRole("heading", { name: "Comments (3)" })).toBeInTheDocument()
        expect(screen.getByText("Level 2 grandchild")).toBeInTheDocument()
    })
})
