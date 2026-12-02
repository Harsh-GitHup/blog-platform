import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import BookmarkButton from "@/components/blog/BookmarkButton"
import { toggleBookmark } from "@/app/actions/post-interactions"
import toast from "react-hot-toast"

const pushMock = jest.fn()
const refreshMock = jest.fn()

jest.mock("next/navigation", () => ({
    useRouter: () => ({
        push: pushMock,
        refresh: refreshMock,
    }),
}))

jest.mock("@/app/actions/post-interactions", () => ({
    toggleBookmark: jest.fn(),
}))

jest.mock("react-hot-toast", () => ({
    __esModule: true,
    default: {
        success: jest.fn(),
        error: jest.fn(),
    },
}))

describe("BookmarkButton Component", () => {
    beforeEach(() => {
        jest.clearAllMocks()
    })

    it("renders initial unsaved state correctly", () => {
        render(
            <BookmarkButton
                postId="post-1"
                initialIsBookmarked={false}
                isAuthenticated={true}
            />
        )

        const button = screen.getByRole("button", { name: /save post/i })
        expect(button).toHaveAttribute("aria-pressed", "false")
        expect(screen.getByText("Save")).toBeInTheDocument()
    })

    it("renders initial saved state correctly", () => {
        render(
            <BookmarkButton
                postId="post-1"
                initialIsBookmarked={true}
                isAuthenticated={true}
            />
        )

        const button = screen.getByRole("button", { name: /remove bookmark/i })
        expect(button).toHaveAttribute("aria-pressed", "true")
        expect(screen.getByText("Saved")).toBeInTheDocument()
    })

    it("handles optimistic toggle and calls toggleBookmark when authenticated", async () => {
        ;(toggleBookmark as jest.Mock).mockResolvedValue({
            success: true,
            action: "saved",
        })

        render(
            <BookmarkButton
                postId="post-1"
                initialIsBookmarked={false}
                isAuthenticated={true}
            />
        )

        const button = screen.getByRole("button", { name: /save post/i })
        fireEvent.click(button)

        expect(screen.getByText("Saved")).toBeInTheDocument()
        expect(button).toHaveAttribute("aria-pressed", "true")

        await waitFor(() => {
            expect(toggleBookmark).toHaveBeenCalledWith("post-1")
            expect(toast.success).toHaveBeenCalled()
            expect(refreshMock).toHaveBeenCalled()
        })
    })

    it("syncs state when initialIsBookmarked prop updates", () => {
        const { rerender } = render(
            <BookmarkButton
                postId="post-1"
                initialIsBookmarked={false}
                isAuthenticated={true}
            />
        )

        expect(screen.getByText("Save")).toBeInTheDocument()

        rerender(
            <BookmarkButton
                postId="post-1"
                initialIsBookmarked={true}
                isAuthenticated={true}
            />
        )

        expect(screen.getByText("Saved")).toBeInTheDocument()
    })

    it("reverts optimistic update and shows error toast on failure", async () => {
        ;(toggleBookmark as jest.Mock).mockResolvedValue({
            success: false,
            error: "Failed to toggle bookmark",
        })

        render(
            <BookmarkButton
                postId="post-1"
                initialIsBookmarked={false}
                isAuthenticated={true}
            />
        )

        const button = screen.getByRole("button", { name: /save post/i })
        fireEvent.click(button)

        expect(screen.getByText("Saved")).toBeInTheDocument()

        await waitFor(() => {
            expect(screen.getByText("Save")).toBeInTheDocument()
            expect(button).toHaveAttribute("aria-pressed", "false")
            expect(toast.error).toHaveBeenCalledWith("Failed to toggle bookmark")
        })
    })

    it("reverts and shows error toast if toggleBookmark throws", async () => {
        ;(toggleBookmark as jest.Mock).mockRejectedValue(new Error("Network failure"))

        render(
            <BookmarkButton
                postId="post-1"
                initialIsBookmarked={true}
                isAuthenticated={true}
            />
        )

        const button = screen.getByRole("button", { name: /remove bookmark/i })
        fireEvent.click(button)

        expect(screen.getByText("Save")).toBeInTheDocument()

        await waitFor(() => {
            expect(screen.getByText("Saved")).toBeInTheDocument()
            expect(button).toHaveAttribute("aria-pressed", "true")
            expect(toast.error).toHaveBeenCalledWith("Failed to toggle bookmark")
        })
    })

    it("prompts and redirects unauthenticated users to /login without calling toggleBookmark", () => {
        render(
            <BookmarkButton
                postId="post-1"
                initialIsBookmarked={false}
                isAuthenticated={false}
            />
        )

        const button = screen.getByRole("button", { name: /save post/i })
        fireEvent.click(button)

        expect(toggleBookmark).not.toHaveBeenCalled()
        expect(toast.error).toHaveBeenCalled()
        expect(pushMock).toHaveBeenCalledWith("/login")
    })
})
