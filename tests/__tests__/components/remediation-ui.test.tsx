import { render, screen, fireEvent, act } from "@testing-library/react"
import FallbackImage from "@/components/FallbackImage"
import BlogSearch from "@/components/BlogSearch"
import { ConfirmModal } from "@/components/ui/confirm-modal"
import { ContactForm } from "@/components/ContactForm"
import { LoginForm } from "@/components/auth/LoginForm"
import { RegisterForm } from "@/components/auth/RegisterForm"
import { signIn } from "next-auth/react"
import toast from "react-hot-toast"
import { useRouter, useSearchParams } from "next/navigation"

const pushMock = jest.fn()

jest.mock("next/navigation", () => ({
    useRouter: jest.fn(),
    useSearchParams: jest.fn(),
}))

jest.mock("next-auth/react", () => ({
    signIn: jest.fn(),
}))

jest.mock("@/lib/actions/user.actions", () => ({
    registerUser: jest.fn(),
}))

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

describe("Audit Remediation UI & Accessibility Suite", () => {
    beforeEach(() => {
        jest.clearAllMocks()
        ;(useRouter as jest.Mock).mockReturnValue({ push: pushMock, refresh: jest.fn() })
        ;(useSearchParams as jest.Mock).mockReturnValue({
            get: jest.fn(() => null),
            toString: jest.fn(() => ""),
        })
    })

    it("FallbackImage renders fallback on invalid URL or image load error", () => {
        const { rerender } = render(
            <FallbackImage
                src="not-a-valid-url"
                alt="Broken"
                width={100}
                height={100}
                fallback={<div data-testid="placeholder">Fallback</div>}
            />
        )
        expect(screen.getByTestId("placeholder")).toBeInTheDocument()

        rerender(
            <FallbackImage
                src="https://loremflickr.com/1000/600/tech"
                alt="Cover"
                width={100}
                height={100}
                fallback={<div data-testid="placeholder">Fallback</div>}
            />
        )
        const img = screen.getByAltText("Cover")
        fireEvent.error(img)
        expect(screen.getByTestId("placeholder")).toBeInTheDocument()
    })

    it("BlogSearch does not push redundantly on initial mount", () => {
        jest.useFakeTimers()
        render(<BlogSearch categories={[{ id: "1", name: "Tech" }]} />)

        expect(screen.getByLabelText("Search articles")).toBeInTheDocument()

        act(() => {
            jest.advanceTimersByTime(600)
        })
        expect(pushMock).not.toHaveBeenCalled()
        jest.useRealTimers()
    })

    it("ConfirmModal exposes dialog ARIA attributes and closes on Escape", () => {
        const onClose = jest.fn()
        render(
            <ConfirmModal
                isOpen={true}
                onClose={onClose}
                onConfirm={jest.fn()}
                title="Delete Item"
                description="Are you sure?"
            />
        )

        const dialog = screen.getByRole("dialog")
        expect(dialog).toHaveAttribute("aria-modal", "true")
        expect(dialog).toHaveAttribute("aria-labelledby")

        fireEvent.keyDown(window, { key: "Escape" })
        expect(onClose).toHaveBeenCalledTimes(1)
    })

    it("ContactForm validates inputs and produces a mailto handoff on valid submission", () => {
        render(<ContactForm />)

        fireEvent.click(screen.getByRole("button", { name: "Send Message" }))
        expect(screen.getByText(/Please enter your name/i)).toBeInTheDocument()
        expect(screen.getByText(/Please enter a valid email/i)).toBeInTheDocument()
        expect(screen.getByText(/Please enter a message/i)).toBeInTheDocument()

        fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Jane Doe" } })
        fireEvent.change(screen.getByLabelText("Email"), {
            target: { value: "jane@example.com" },
        })
        fireEvent.change(screen.getByLabelText("Message"), {
            target: { value: "Hello, I have a question about publishing." },
        })
        fireEvent.click(screen.getByRole("button", { name: "Send Message" }))

        expect(screen.getByText("Message ready to send")).toBeInTheDocument()
        const mailtoLink = screen.getByRole("link", { name: /Open Email Client/i })
        expect(mailtoLink).toHaveAttribute("href", expect.stringContaining("mailto:support@blogify.com"))
    })

    it("LoginForm and RegisterForm associate labels with inputs and provide toggle aria-labels", () => {
        const { unmount } = render(<LoginForm />)
        expect(screen.getByLabelText("Username or Email")).toBeInTheDocument()
        expect(screen.getByLabelText("Password")).toBeInTheDocument()
        expect(screen.getByRole("button", { name: "Show password" })).toBeInTheDocument()
        unmount()

        render(<RegisterForm />)
        expect(screen.getByLabelText("Full Name")).toBeInTheDocument()
        expect(screen.getByLabelText("Email Address")).toBeInTheDocument()
        expect(screen.getByLabelText("Password")).toBeInTheDocument()
        expect(screen.getByLabelText("Username")).toBeInTheDocument()
        expect(screen.getByRole("button", { name: "Show password" })).toBeInTheDocument()
    })

    it("LoginForm treats NextAuth csrf=true or /api/auth/ redirect URLs as failed sign-ins", async () => {
        ;(signIn as jest.Mock).mockResolvedValue({
            ok: true,
            error: null,
            status: 200,
            url: "http://localhost:3000/api/auth/signin?csrf=true",
        })

        render(<LoginForm />)
        fireEvent.change(screen.getByLabelText("Username or Email"), {
            target: { value: "invalid@example.com" },
        })
        fireEvent.change(screen.getByLabelText("Password"), {
            target: { value: "wrongpassword" },
        })

        await act(async () => {
            fireEvent.submit(screen.getByRole("button", { name: "Sign in" }).closest("form")!)
        })

        expect(toast.error).toHaveBeenCalledWith("Invalid email or password")
        expect(toast.success).not.toHaveBeenCalled()
    })
})
