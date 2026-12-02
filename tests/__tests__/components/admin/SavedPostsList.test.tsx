import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import SavedPostsList, { SavedBookmarkItem } from "@/components/admin/SavedPostsList"
import { toggleBookmark } from "@/app/actions/post-interactions"
import toast from "react-hot-toast"

const refreshMock = jest.fn()

jest.mock("next/navigation", () => ({
    useRouter: () => ({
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

const sampleBookmarks: SavedBookmarkItem[] = [
    {
        id: "bm-1",
        createdAt: "2026-12-01T10:00:00.000Z",
        post: {
            id: "post-1",
            title: "Understanding Server Actions",
            slug: "understanding-server-actions",
            excerpt: "A deep dive into Next.js mutations.",
            image: null,
            publishedAt: "2026-11-20T10:00:00.000Z",
            createdAt: "2026-11-19T10:00:00.000Z",
            readingTime: 6,
            author: { name: "Jane Doe", username: "janedoe" },
            category: { name: "Engineering" },
        },
    },
]

describe("SavedPostsList Component", () => {
    beforeEach(() => {
        jest.clearAllMocks()
    })

    it("renders empty state with link to /blog when there are no saved posts", () => {
        render(<SavedPostsList initialBookmarks={[]} />)

        expect(screen.getByText(/No saved posts yet/i)).toBeInTheDocument()
        const exploreLink = screen.getByRole("link", { name: /Explore Articles/i })
        expect(exploreLink).toHaveAttribute("href", "/blog")
    })

    it("renders saved post metadata and article links", () => {
        render(<SavedPostsList initialBookmarks={sampleBookmarks} />)

        expect(screen.getByText("Engineering")).toBeInTheDocument()
        const titleLink = screen.getByRole("link", {
            name: "Understanding Server Actions",
        })
        expect(titleLink).toHaveAttribute("href", "/blog/understanding-server-actions")
        expect(screen.getByText(/Jane Doe/)).toBeInTheDocument()
        expect(screen.getByText(/A deep dive into Next.js mutations\./)).toBeInTheDocument()
    })

    it("removes a post when clicking Remove and refreshes router", async () => {
        ;(toggleBookmark as jest.Mock).mockResolvedValue({
            success: true,
            action: "removed",
        })

        render(<SavedPostsList initialBookmarks={sampleBookmarks} />)

        const removeBtn = screen.getByRole("button", {
            name: /Remove Understanding Server Actions from saved posts/i,
        })
        fireEvent.click(removeBtn)

        await waitFor(() => {
            expect(toggleBookmark).toHaveBeenCalledWith("post-1")
            expect(toast.success).toHaveBeenCalledWith("Removed from saved posts")
            expect(refreshMock).toHaveBeenCalled()
            expect(screen.getByText(/No saved posts yet/i)).toBeInTheDocument()
        })
    })

    it("keeps the item and displays an error toast when toggleBookmark fails", async () => {
        ;(toggleBookmark as jest.Mock).mockResolvedValue({
            success: false,
            error: "Failed to toggle bookmark",
        })

        render(<SavedPostsList initialBookmarks={sampleBookmarks} />)

        const removeBtn = screen.getByRole("button", {
            name: /Remove Understanding Server Actions from saved posts/i,
        })
        fireEvent.click(removeBtn)

        await waitFor(() => {
            expect(toast.error).toHaveBeenCalledWith("Failed to toggle bookmark")
            expect(screen.getByText("Understanding Server Actions")).toBeInTheDocument()
        })
    })

    it("keeps the item and displays an error toast when toggleBookmark throws", async () => {
        ;(toggleBookmark as jest.Mock).mockRejectedValue(new Error("Network error"))

        render(<SavedPostsList initialBookmarks={sampleBookmarks} />)

        const removeBtn = screen.getByRole("button", {
            name: /Remove Understanding Server Actions from saved posts/i,
        })
        fireEvent.click(removeBtn)

        await waitFor(() => {
            expect(toast.error).toHaveBeenCalledWith("Failed to remove bookmark")
            expect(screen.getByText("Understanding Server Actions")).toBeInTheDocument()
        })
    })
})
