import { render, screen } from "@testing-library/react"
import { PostStatusBadge } from "@/components/admin/PostStatusBadge"

describe("PostStatusBadge", () => {
    it("renders PUBLISHED status without scheduled timestamp", () => {
        render(<PostStatusBadge status="PUBLISHED" scheduledPublishAt={null} />)
        expect(screen.getByText("PUBLISHED")).toBeInTheDocument()
    })

    it("renders SCHEDULED status with formatted publish date", () => {
        render(
            <PostStatusBadge
                status="SCHEDULED"
                scheduledPublishAt="2026-12-15T12:00:00Z"
            />
        )
        expect(screen.getByText("SCHEDULED")).toBeInTheDocument()
        expect(screen.getByText("Dec 15, 2026")).toBeInTheDocument()
    })

    it("renders DRAFT status badge", () => {
        render(<PostStatusBadge status="DRAFT" />)
        expect(screen.getByText("DRAFT")).toBeInTheDocument()
    })
})
