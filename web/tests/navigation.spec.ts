import { test, expect } from "@playwright/test";
import { navigate } from "./workspace-navigation";
for (const width of [1440, 1160, 390]) {
  test(`workspace navigation is visible and clickable at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/");
    for (const id of [
      "eks-addons",
      "storage",
      "advisor",
      "eks-node-watch",
      "workloads",
    ]) {
      await navigate(page, id);
      await expect(page.locator(`[data-section="${id}"]`)).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
  });
}
