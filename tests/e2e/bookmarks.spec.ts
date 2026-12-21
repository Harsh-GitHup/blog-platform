import { test, expect } from "@playwright/test"

test.describe("Reader Bookmarking System", () => {
    test("redirects unauthenticated users away from /[username]?tab=saved", async ({
        page,
    }) => {
        await page.goto("/janedoe?tab=saved", { timeout: 60000 })
        await expect(page).toHaveURL("http://localhost:3000/login", { timeout: 30000 })
    })

    test("redirects guest clicking BookmarkButton on an article to /login", async ({
        page,
    }) => {
        await page.goto("/blog")
        await page.getByRole("heading", { name: /Explore All Articles/i }).waitFor({ timeout: 30000 })
        const articleLinks = page.locator('a[href^="/blog/"]')
        const count = await articleLinks.count()
        test.skip(count === 0, "No published articles available in database")

        await expect(async () => {
            if (!/\/blog\/.+/.test(page.url())) {
                await articleLinks.first().click()
            }
            await expect(page).toHaveURL(/.*\/blog\/.+/, { timeout: 15000 })
        }).toPass({ timeout: 60000 })

        const saveButton = page.getByRole("button", { name: /save post/i })
        await expect(saveButton).toBeVisible()
        await saveButton.click()

        await expect(page).toHaveURL(/.*\/login/)
    })

    test("allows signed-in user to save a post, see it under /[username]?tab=saved, and remove it", async ({
        page,
    }) => {
        await page.goto("/login")
        await page.getByPlaceholder("name@example.com").fill("admin@example.com")
        await page.locator('input[type="password"]').fill("password123")
        await page.getByRole("button", { name: /Sign In/i }).click()
        await page.waitForURL("http://localhost:3000/")

        await page.goto("/blog")
        await page.getByRole("heading", { name: /Explore All Articles/i }).waitFor({ timeout: 30000 })
        const articleLinks = page.locator('a[href^="/blog/"]')
        const count = await articleLinks.count()
        test.skip(count === 0, "No published articles available in database")

        await articleLinks.first().click()
        const title = (await page.locator("article h1").textContent())?.trim() || ""

        const saveBtn = page.getByRole("button", { name: /save post|remove bookmark/i })
        await saveBtn.click()
        await expect(page.getByRole("button", { name: /remove bookmark/i })).toBeVisible()

        await page.getByRole("link", { name: /Dashboard/i }).first().click()
        const savedTab = page.getByRole("tab", { name: /Saved Posts/i })
        await expect(savedTab).toBeVisible()
        await savedTab.click()

        await expect(page).toHaveURL(/.*\?tab=saved/)
        if (title) {
            await expect(page.getByRole("link", { name: title })).toBeVisible()
            await page
                .getByRole("button", { name: new RegExp(`Remove ${title} from saved posts`, "i") })
                .click()
            await expect(page.getByRole("link", { name: title })).toHaveCount(0)
        }
    })
})
