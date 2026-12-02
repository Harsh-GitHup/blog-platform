/**
 * @jest-environment node
 */
import { GET, POST } from "@/app/api/cron/publish-scheduled/route"
import { publishDueScheduledPosts } from "@/app/actions/post-scheduling"

jest.mock("@/app/actions/post-scheduling", () => ({
    publishDueScheduledPosts: jest.fn(),
}))

const mockPublishDue = publishDueScheduledPosts as jest.Mock

describe("/api/cron/publish-scheduled route handler", () => {
    beforeEach(() => {
        jest.clearAllMocks()
    })

    it("rejects missing or non-Bearer Authorization headers with 401 without calling action", async () => {
        const noAuthReq = new Request("http://localhost:3000/api/cron/publish-scheduled")
        const noAuthRes = await GET(noAuthReq)
        expect(noAuthRes.status).toBe(401)

        const basicAuthReq = new Request("http://localhost:3000/api/cron/publish-scheduled", {
            method: "POST",
            headers: { authorization: "Basic abc" },
        })
        const basicAuthRes = await POST(basicAuthReq)
        expect(basicAuthRes.status).toBe(401)
        expect(mockPublishDue).not.toHaveBeenCalled()
    })

    it("forwards Bearer token on GET and returns published summary on success", async () => {
        mockPublishDue.mockResolvedValue({
            success: true,
            publishedCount: 2,
            slugs: ["post-1", "post-2"],
        })

        const req = new Request("http://localhost:3000/api/cron/publish-scheduled", {
            headers: { authorization: "Bearer secret-123" },
        })
        const res = await GET(req)

        expect(res.status).toBe(200)
        expect(mockPublishDue).toHaveBeenCalledWith("secret-123")
        await expect(res.json()).resolves.toEqual({
            publishedCount: 2,
            slugs: ["post-1", "post-2"],
        })
    })

    it("returns 401 when action rejects CRON_SECRET on POST", async () => {
        mockPublishDue.mockResolvedValue({ success: false, error: "Unauthorized" })

        const req = new Request("http://localhost:3000/api/cron/publish-scheduled", {
            method: "POST",
            headers: { authorization: "Bearer wrong-secret" },
        })
        const res = await POST(req)

        expect(res.status).toBe(401)
        await expect(res.json()).resolves.toEqual({ error: "Unauthorized" })
    })
})
