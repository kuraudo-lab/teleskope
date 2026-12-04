import { test, expect } from "@playwright/test";

const enable = async (page: import("@playwright/test").Page) => {
  await page.locator("#experimentalSpatial").click();
  await expect(page.locator(".spatial-view")).toBeVisible();
};
const select = async (
  page: import("@playwright/test").Page,
  query = "coredns",
  kind = "Deployment",
) => {
  await page.locator(".spatial-view #search").fill(query);
  await page
    .locator(".spatial-view [data-result]")
    .filter({ hasText: kind })
    .first()
    .click();
  await expect(page.locator("#inspector.selected")).toBeVisible();
};
test("spatial is opt-in, persists, and restores the unchanged classic view", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.locator("#topologySvg")).toBeVisible();
  await expect(page.locator(".spatial-view")).toHaveCount(0);
  await page.locator("#topology-search").fill("aws-node");
  await enable(page);
  await expect(page.locator(".spatial-view")).toHaveAttribute(
    "data-visible-edges",
    "0",
  );
  await expect(page.locator(".spatial-view .left")).toHaveCSS(
    "background-color",
    "rgba(15, 23, 33, 0.96)",
  );
  await page.reload();
  await expect(page.locator(".spatial-view")).toBeVisible();
  await expect(page.locator(".app-topbar")).toHaveCount(0);
  await expect(page.locator("#nav")).toHaveCount(0);
  await expect(page.locator(".spatial-topbar")).toBeVisible();
  const header = await page.locator(".spatial-topbar").boundingBox();
  expect(header!.x).toBe(0);
  expect(header!.y).toBe(0);
  expect(header!.height).toBe(68);
  const scene = await page.locator(".spatial-view").boundingBox();
  expect(scene!.x).toBe(0);
  expect(scene!.y).toBe(68);
  expect(scene!.width).toBe(1440);
  await page.locator("#experimentalSpatial").click();
  await expect(page.locator("#topologySvg")).toBeVisible();
  await expect(page.locator("#topology-search")).toHaveValue("aws-node");
  await page.reload();
  await expect(page.locator("#topologySvg")).toBeVisible();
  expect(errors).toEqual([]);
});
test("real evidence, traversal, camera, filtering and detail sections", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await enable(page);
  await select(page);
  await expect(page.locator(".spatial-view #detail-body")).toHaveCSS(
    "display",
    "block",
  );
  const selected = await page
    .locator(".spatial-view")
    .getAttribute("data-selected");
  await expect(page.locator("#detail-body")).toContainText(
    "not measured usage",
  );
  await expect(page.locator("#detail-body")).not.toContainText("Synthetic");
  await page.getByRole("button", { name: "Config", exact: true }).click();
  await expect(page.locator("#detail-body")).toContainText("coredns:v");
  await page.getByRole("button", { name: "Events", exact: true }).click();
  await expect(page.locator("#detail-body")).toContainText(
    "No resource-scoped Kubernetes events",
  );
  await page.getByRole("button", { name: "Relations", exact: true }).click();
  await page.locator("#detail-body [data-node]").first().click();
  await expect(page.locator(".spatial-view")).not.toHaveAttribute(
    "data-selected",
    selected!,
  );
  await page
    .getByRole("button", { name: "Previous selected resource" })
    .click();
  await expect(page.locator(".spatial-view")).toHaveAttribute(
    "data-selected",
    selected!,
  );
  await page.locator(".spatial-view #plus").click();
  await expect(page.locator(".spatial-view #zoom")).not.toHaveText("100%");
  await page.locator(".spatial-view #top").click();
  await expect(page.locator(".spatial-view #top")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("#resourceType")).toHaveCount(0);
  await page.locator('.spatial-view [data-ns="kube-system"]').click();
  await expect(page.locator("#inspector")).not.toHaveClass(/selected/);
  await expect(page.locator(".spatial-view #crumb")).toContainText(
    "kube-system",
  );
  await select(page);
  await page.screenshot({ path: testInfo.outputPath("spatial-details.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  const box = await page.locator("#inspector").boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "Config", exact: true }).click();
  await expect(page.locator("#detail-body")).toContainText("Container");
});
test("accepted publications retain selection and detail scroll; deletions clear it", async ({
  page,
  request,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const publication = await (await request.get("/api/snapshot")).json();
  await page.route("**/api/snapshot", (route) =>
    route.fulfill({ json: publication }),
  );
  await page.route("**/api/topology**", (route) =>
    route.fulfill({ status: 503, body: "Full publication fallback" }),
  );
  await page.goto("/");
  await enable(page);
  await select(page);
  const id = await page.locator(".spatial-view").getAttribute("data-selected");
  await page.getByRole("button", { name: "Config", exact: true }).click();
  await page.locator("#detail-body").evaluate((el) => (el.scrollTop = 150));
  const zoom = await page.locator(".spatial-view #zoom").textContent();
  publication.revision += 1;
  publication.graph.revision = publication.revision;
  await page.evaluate(() =>
    document.dispatchEvent(new Event("teleskope:refresh")),
  );
  await expect(page.locator("#ui-root")).toHaveAttribute(
    "data-revision",
    String(publication.revision),
  );
  await expect(page.locator(".spatial-view")).toHaveAttribute(
    "data-selected",
    id!,
  );
  await expect(page.locator('[data-detail="config"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(
    await page.locator("#detail-body").evaluate((el) => el.scrollTop),
  ).toBe(150);
  await expect(page.locator(".spatial-view #zoom")).toHaveText(zoom!);
  publication.revision += 1;
  publication.graph.revision = publication.revision;
  publication.graph.nodes = publication.graph.nodes.filter(
    (n: any) => n.id !== id,
  );
  publication.graph.edges = publication.graph.edges.filter(
    (e: any) => e.source !== id && e.target !== id,
  );
  await page.evaluate(() =>
    document.dispatchEvent(new Event("teleskope:refresh")),
  );
  await expect(page.locator("#spatial-message")).toContainText(
    "no longer in this graph revision",
  );
  await expect(page.locator("#inspector")).not.toHaveClass(/selected/);
});
test("unsupported canvas falls back without trapping users in the experiment", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (...args: any[]) {
      if (this.id === "world") return null;
      return (getContext as any).apply(this, args);
    } as any;
  });
  await page.goto("/");
  await page.locator("#experimentalSpatial").click();
  await expect(page.locator("#topologySvg")).toBeVisible();
  await expect(page.locator(".spatial-view")).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText(
    "classic view has been restored",
  );
  await page.reload();
  await expect(page.locator("#topologySvg")).toBeVisible();
});
