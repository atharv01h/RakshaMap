import { expect, test } from "@playwright/test";

const VIEWPORT_WIDTHS = [320, 360, 375, 390, 412, 430, 768, 1024, 1440, 1920];

test.describe("RakshaMap E2E & Responsive Verification", () => {
  test("core pages render without horizontal overflow across all required widths", async ({ page }) => {
    for (const width of VIEWPORT_WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/statistics");
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(overflow, `Horizontal overflow detected at width ${width}px`).toBe(false);
    }
  });

  test("creator attribution, emergency SOS 112, and pages render cleanly", async ({ page }) => {
    await page.goto("/about");
    await expect(page.getByText("Designed and Developed by Atharv Hatwar").first()).toBeVisible();
    await expect(page.locator('a[href="https://github.com/atharv01h"]').first()).toBeVisible();

    await page.goto("/emergency");
    await expect(page.locator('a[href="tel:112"]').first()).toBeVisible();

    await page.goto("/admin");
    await expect(page.getByText("Protected Admin Portal")).toBeVisible();
  });
});

