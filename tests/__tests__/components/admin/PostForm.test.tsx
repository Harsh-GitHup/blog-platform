import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import { PostForm } from "@/components/admin/PostForm"
import { createPost } from "@/lib/actions/post.actions"
import { toDateTimeLocalValue } from "@/lib/utils"
import toast from "react-hot-toast"

jest.mock("next/navigation", () => ({
    useRouter: () => ({
        push: jest.fn(),
        refresh: jest.fn(),
    }),
}))

jest.mock("@/lib/actions/post.actions", () => ({
    createPost: jest.fn(),
    updatePost: jest.fn(),
}))

jest.mock("@/components/Editor", () => {
    return function MockEditor({
        onChange,
        initialContent,
    }: {
        onChange: (value: string) => void
        initialContent?: string
    }) {
        return (
            <textarea
                aria-label="Content"
                defaultValue={initialContent || ""}
                onChange={(e) => onChange(e.target.value)}
            />
        )
    }
})

jest.mock("@/lib/uploadthing", () => ({
    UploadDropzone: () => <div data-testid="upload-dropzone" />,
}))

jest.mock("react-hot-toast", () => ({
    __esModule: true,
    default: {
        success: jest.fn(),
        error: jest.fn(),
    },
}))

const mockCreatePost = createPost as jest.Mock

describe("PostForm Scheduling UI", () => {
    beforeEach(() => {
        jest.clearAllMocks()
    })

    it("disables Schedule Post until a schedule timestamp is chosen and submits SCHEDULED payload", async () => {
        mockCreatePost.mockResolvedValue({ success: true, post: { id: "post-1" } })

        render(<PostForm userId="user-1" username="alice" />)

        const scheduleButton = screen.getByRole("button", { name: "Schedule Post" })
        expect(scheduleButton).toBeDisabled()

        fireEvent.change(screen.getByLabelText("Post Title"), {
            target: { value: "Scheduled Launch" },
        })
        fireEvent.change(screen.getByLabelText("Content"), {
            target: { value: "Long enough post content for validation." },
        })

        const futureLocal = toDateTimeLocalValue(new Date(Date.now() + 7_200_000))
        fireEvent.change(screen.getByLabelText("Schedule Publish"), {
            target: { value: futureLocal },
        })

        expect(scheduleButton).toBeEnabled()
        fireEvent.click(scheduleButton)

        await waitFor(() => {
            expect(mockCreatePost).toHaveBeenCalledWith(
                expect.objectContaining({
                    title: "Scheduled Launch",
                    slug: "scheduled-launch",
                    status: "SCHEDULED",
                    scheduledPublishAt: expect.any(String),
                })
            )
        })
        expect(toast.success).toHaveBeenCalledWith("Post scheduled successfully!")
    })

    it("rejects past scheduled timestamp on submission without calling createPost", async () => {
        render(<PostForm userId="user-1" username="alice" />)

        fireEvent.change(screen.getByLabelText("Post Title"), {
            target: { value: "Past Launch" },
        })
        fireEvent.change(screen.getByLabelText("Content"), {
            target: { value: "Long enough post content for validation." },
        })

        const pastLocal = toDateTimeLocalValue(new Date(Date.now() - 3_600_000))
        fireEvent.change(screen.getByLabelText("Schedule Publish"), {
            target: { value: pastLocal },
        })

        fireEvent.click(screen.getByRole("button", { name: "Schedule Post" }))

        await waitFor(() => {
            expect(toast.error).toHaveBeenCalledWith(
                "Scheduled publish time must be in the future"
            )
        })
        expect(mockCreatePost).not.toHaveBeenCalled()
    })
})
