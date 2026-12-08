import { test, expect } from "@playwright/test";
import { navigate, actions } from "./workspace-navigation";
for (const width of [1440, 390])
  test(`reviewed workspace geometry, details and theme at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    for (const id of ["workloads", "advisor", "eks-node-watch", "eks"]) {
      await page.goto("/?page=" + id);
      const inspector = page.locator(".workspace-ui .inspector");
      await expect(inspector).toBeVisible();
      const main = (await page.locator(".workspace-page main").boundingBox())!,
        side = (await inspector.boundingBox())!,
        header = (await page.locator(".app-header").boundingBox())!;
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      if (width === 1440) {
        expect(main.x).toBe(184);
        expect(side.width).toBe(292);
        expect(main.width).toBe(964);
        expect(header.height).toBe(57);
      } else {
        expect(side.width).toBe(width);
        expect(side.y).toBeGreaterThanOrEqual(main.y + main.height - 1);
        expect(header.height).toBeLessThan(100);
      }
    }
    await actions(page);
    await page.locator("#themeToggle").click();
    await expect(page.locator(".cluster-map")).toBeVisible();
    expect(errors).toEqual([]);
  });
test("inventory filters actual rows, selects individual Pods and opens the same resource in Explore", async ({
  page,
}) => {
  await page.goto("/?page=workloads");
  await page.locator("#workloadSearch").fill("aws-node");
  await expect(page.locator("#workloadsTable .resource-name")).toHaveCount(1);
  await page.locator("#workloadsTable .resource-name").click();
  await expect(page.locator(".inspector-head h2")).toHaveText("aws-node");
  await page.getByRole("button", { name: "Pods 8", exact: true }).click();
  const pod = page.locator("#podsTable .resource-name").first();
  const name = (await pod.innerText()).trim();
  await pod.click();
  await expect(page.locator(".inspector-head h2")).toHaveText(name);
  await expect(page.locator("#podsTable tr.selected")).toHaveCount(1);
  await page.getByRole("button", { name: "Open in Explore" }).click();
  await expect(page.locator(".spatial-view")).toBeVisible();
  await expect(page.locator("#drawer")).toHaveCount(0);
  await expect(page.locator("#inspector h2")).toHaveText(name);
  await page.locator("#spatial").click();
  await expect(page.locator("#spatial")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
test("advisor keeps Unknown independent of coverage, and exposes all collected evidence", async ({
  page,
}) => {
  await page.goto("/?page=advisor");
  await page
    .locator("#advisor-status-filters")
    .getByRole("button", { name: /Unknown/ })
    .click();
  const first = page.locator(".finding").first();
  await first.click();
  await expect(page.locator(".inspector")).toBeVisible();
  await expect(page.locator(".inspector .status-row")).toContainText("Unknown");
  await page
    .locator(".inspector")
    .getByRole("tab", { name: "Evidence", exact: true })
    .click();
  await expect(page.locator(".inspector")).toContainText("Rule & freshness");
  await page
    .locator(".inspector")
    .getByRole("button", { name: "Close inspector" })
    .click();
  await expect(page.locator(".inspector")).toHaveCount(0);
  await first.click();
  await expect(page.locator(".inspector")).toBeVisible();
  await navigate(page, "eks");
  await page.locator(".map-object").last().click();
  await expect(page.locator(".inspector .eyebrow")).toHaveText(
    "Managed nodegroup",
  );
  await page
    .locator(".inspector")
    .getByRole("tab", { name: "Network", exact: true })
    .click();
  await expect(page.locator(".inspector")).toContainText("Public access CIDRs");
});
