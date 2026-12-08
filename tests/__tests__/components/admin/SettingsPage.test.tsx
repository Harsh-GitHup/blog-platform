import { render, screen } from "@testing-library/react"
import SettingsPage from "@/app/(dashboard)/[username]/settings/page"
import { getServerSession } from "next-auth"
import { db } from "@/lib/db"

jest.mock("next-auth", () => ({
    getServerSession: jest.fn(),
}))

jest.mock("@/lib/auth", () => ({
    authOptions: {},
}))

jest.mock("next/navigation", () => ({
    redirect: jest.fn(),
}))

jest.mock("@/lib/db", () => ({
    db: {
        user: {
            findUnique: jest.fn(),
        },
    },
}))

jest.mock("@/components/admin/SettingsForm", () => ({
    SettingsForm: () => <div data-testid="settings-form" />,
}))

jest.mock("@/components/admin/PasswordForm", () => ({
    PasswordForm: () => <div data-testid="password-form" />,
}))

jest.mock("@/components/admin/CleanupButton", () => ({
    CleanupButton: () => <button type="button">Run Image Cleanup</button>,
}))

const mockGetServerSession = getServerSession as jest.Mock
const mockUserFindUnique = db.user.findUnique as jest.Mock

describe("SettingsPage role visibility", () => {
    beforeEach(() => {
        jest.clearAllMocks()
    })

    it("hides CleanupButton and Database & Storage section from non-admin READER accounts", async () => {
        mockGetServerSession.mockResolvedValue({ user: { id: "user-1", role: "READER" } })
        mockUserFindUnique.mockResolvedValue({
            id: "user-1",
            name: "Reader User",
            image: "",
            username: "reader1",
            email: "reader@example.com",
            role: "READER",
        })

        const element = await SettingsPage()
        render(element)

        expect(screen.getByTestId("settings-form")).toBeInTheDocument()
        expect(screen.getByTestId("password-form")).toBeInTheDocument()
        expect(screen.queryByText("Database & Storage")).not.toBeInTheDocument()
        expect(screen.queryByRole("button", { name: "Run Image Cleanup" })).not.toBeInTheDocument()
    })

    it("renders CleanupButton and Database & Storage section for ADMIN accounts", async () => {
        mockGetServerSession.mockResolvedValue({ user: { id: "admin-1", role: "ADMIN" } })
        mockUserFindUnique.mockResolvedValue({
            id: "admin-1",
            name: "Admin User",
            image: "",
            username: "admin1",
            email: "admin@example.com",
            role: "ADMIN",
        })

        const element = await SettingsPage()
        render(element)

        expect(screen.getByText("Database & Storage")).toBeInTheDocument()
        expect(screen.getByRole("button", { name: "Run Image Cleanup" })).toBeInTheDocument()
    })
})
