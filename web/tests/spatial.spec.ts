import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { spatialCatalog } from "../src/domain/spatial-catalog.js";

const enable = async (page: import("@playwright/test").Page) => {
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

test("every resource model renders through the production explorer without fallback", async ({
  page,
  request,
}) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  const publication = await (await request.get("/api/snapshot")).json();
  const template = publication.graph.nodes[0];
  publication.graph.nodes = spatialCatalog.map((model) => ({
    ...template,
    id: `catalog-${model.kind}`,
    uid: undefined,
    name: `catalog-${model.kind}`,
    kind: model.kind.toLowerCase(),
    metadata: { resourceKind: model.kind },
    scope: { ...template.scope, namespace: "catalog" },
    findingRefs: [],
    metrics: [],
    parentId: undefined,
  }));
  publication.graph.edges = [];
  await page.route("**/api/snapshot", (route) =>
    route.fulfill({ json: publication }),
  );
  await page.route("**/api/topology**", (route) =>
    route.fulfill({ status: 503, body: "Full publication fallback" }),
  );
  await page.goto("/");
  await enable(page);
  const scene = page.locator(".spatial-view");
  for (const model of spatialCatalog) {
    await page.locator(".spatial-view #search").fill(`catalog-${model.kind}`);
    await page.locator(`[data-result="catalog-${model.kind}"]`).click();
    await expect(scene).toHaveAttribute("data-selected-model", model.kind);
    await expect(scene).toHaveAttribute("data-zoom-level", "details");
    await expect(page.locator("#inspector.selected h2")).toHaveText(
      `catalog-${model.kind}`,
    );
    expect(
      Number(await scene.getAttribute("data-visible-nodes")),
    ).toBeGreaterThan(0);
  }
  expect(errors).toEqual([]);
});
test("new explorer is the only overview, including legacy preferences and URLs", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("teleskope.experimental.spatial", "false"),
  );
  await page.goto("/?view=graph&topologyMode=table");
  await expect(page.locator(".spatial-view")).toHaveAttribute(
    "data-view-mode",
    "top",
  );
  await expect(
    page.locator("#experimentalSpatial, #topologySvg, .app-topbar"),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /Classic|⌘ Graph/ }),
  ).toHaveCount(0);
  const header = await page.locator(".spatial-topbar").boundingBox();
  expect(header!.height).toBe(57);
  await select(page);
  const selected = await page
    .locator(".spatial-view")
    .getAttribute("data-selected");
  await page.reload();
  await expect(page.locator(".spatial-view")).toHaveAttribute(
    "data-selected",
    selected!,
  );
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
test("unsupported canvas offers Inventory without resurrecting the old page", async ({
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
  await expect(page.locator(".explore-unavailable")).toContainText(
    "Explore unavailable",
  );
  await expect(page.locator("#topologySvg, .spatial-view")).toHaveCount(0);
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.locator(".explore-unavailable")).toBeVisible();
  await page
    .getByRole("button", { name: "Open Inventory", exact: true })
    .click();
  await expect(page.locator("#workloadsTable")).toBeVisible();
});

test("relationship motion uses an isolated layer and respects pause and reduced motion", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await enable(page);
  const scene = page.locator(".spatial-view");
  await page.locator("#spatial").click();
  await expect(scene).toHaveAttribute("data-motion-state", "idle");
  await select(page);
  await expect(scene).toHaveAttribute("data-motion-state", "running");
  await expect(page.locator(".spatial-view #zoom")).toHaveText("155%");
  await page.waitForTimeout(400);
  const base = await page
    .locator("#world")
    .evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const effect = await page
    .locator("#spatial-effects")
    .evaluate((c: HTMLCanvasElement) => c.toDataURL());
  await page.waitForTimeout(350);
  expect(
    await page
      .locator("#world")
      .evaluate((c: HTMLCanvasElement) => c.toDataURL()),
  ).toBe(base);
  expect(
    await page
      .locator("#spatial-effects")
      .evaluate((c: HTMLCanvasElement) => c.toDataURL()),
  ).not.toBe(effect);
  await page.locator("#motion").click();
  await expect(scene).toHaveAttribute("data-motion-state", "paused");
  const paused = await scene.getAttribute("data-motion-frame");
  await page.waitForTimeout(150);
  await expect(scene).toHaveAttribute("data-motion-frame", paused!);
  await page.locator("#motion").click();
  await expect(scene).toHaveAttribute("data-motion-state", "running");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(scene).toHaveAttribute("data-motion-state", "reduced");
  await expect(page.locator("#motion")).toBeDisabled();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(scene).toHaveAttribute("data-motion-state", "running");
  await page.getByRole("button", { name: "Clear selection" }).click();
  await expect(scene).toHaveAttribute("data-motion-state", "idle");
  await expect(scene).toHaveAttribute("data-visible-edges", "0");
  await select(page);
  await page.waitForTimeout(450);
  const detached = await scene.elementHandle();
  await page.locator('.spatial-global-nav [data-target="workloads"]').click();
  const stopped = await detached!.getAttribute("data-motion-frame");
  await page.waitForTimeout(150);
  expect(await detached!.getAttribute("data-motion-frame")).toBe(stopped);
  expect(errors).toEqual([]);
});

test("semantic zoom collapses to namespaces and reveals workloads then Pods", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await enable(page);
  const scene = page.locator(".spatial-view");
  await page.locator("#spatial").click();
  for (let i = 0; i < 4; i++) {
    await page.locator("#minus").click();
    await page.waitForTimeout(30);
  }
  await expect(scene).toHaveAttribute("data-zoom-level", "namespaces");
  await expect(scene).toHaveAttribute("data-visible-nodes", "0");
  expect(
    Number(await scene.getAttribute("data-visible-namespaces")),
  ).toBeGreaterThan(0);
  await page.locator('[data-ns="kube-system"]').click();
  await expect(scene).toHaveAttribute("data-zoom-level", "resources");
  expect(
    Number(await scene.getAttribute("data-visible-nodes")),
  ).toBeGreaterThan(0);
  await expect(scene).toHaveAttribute("data-visible-pods", "0");
  // Search is independent of level and jumps straight to a hidden Pod.
  await select(page, "coredns", "Pod");
  await expect(scene).toHaveAttribute("data-zoom-level", "details");
  expect(Number(await scene.getAttribute("data-visible-pods"))).toBeGreaterThan(
    0,
  );
  const selected = await scene.getAttribute("data-selected");
  for (let i = 0; i < 5; i++) {
    await page.locator("#minus").click();
    await page.waitForTimeout(30);
  }
  await expect(scene).toHaveAttribute("data-zoom-level", "namespaces");
  await expect(scene).toHaveAttribute("data-visible-nodes", "0");
  await expect(scene).toHaveAttribute("data-visible-edges", "0");
  await expect(scene).toHaveAttribute("data-selected", selected!);
  await expect(page.locator("#inspector.selected")).toBeVisible();
  await page.locator("#spatial-focus").click();
  await expect(scene).toHaveAttribute("data-zoom-level", "details");
  await expect(scene).toHaveAttribute("data-selected", selected!);
  await page.locator("#home").click();
  await expect(scene).toHaveAttribute("data-selected", "");
  await expect(page.locator("#inspector")).not.toBeVisible();
});

test("large graphs keep a clean finite viewport at distant zoom, pan, orbit and resize", async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(pathToFileURL(resolve(".fixtures/large.html")).href);
  await enable(page);
  const scene = page.locator(".spatial-view");
  await page.locator("#spatial").click();
  await expect(scene).toHaveAttribute("data-zoom-level", "namespaces");
  await expect(scene).toHaveAttribute("data-visible-nodes", "0");
  await page.screenshot({ path: testInfo.outputPath("large-namespaces.png") });
  const canvasBox = (await page.locator("#world").boundingBox())!;
  const center = {
    x: canvasBox.x + canvasBox.width / 2,
    y: canvasBox.y + canvasBox.height * 0.49,
  };
  // The single namespace in this fixture is centered; exercise the model's
  // actual hit target, not just its alternative navigator button.
  await page.mouse.click(center.x, center.y);
  await expect(scene).toHaveAttribute("data-zoom-level", "resources");
  expect(
    Number(await scene.getAttribute("data-visible-nodes")),
  ).toBeGreaterThan(0);
  await page.locator("#home").click();
  await expect(scene).toHaveAttribute("data-zoom-level", "namespaces");
  const initialZoom =
    parseFloat((await page.locator("#zoom").textContent())!) / 100;
  await page.mouse.move(center.x, center.y);
  await page.mouse.wheel(0, -Math.log(0.9 / initialZoom) / 0.0015);
  await expect(scene).toHaveAttribute("data-zoom-level", "resources");
  expect(
    Number(await scene.getAttribute("data-visible-nodes")),
  ).toBeGreaterThan(0);
  await expect(scene).toHaveAttribute("data-visible-pods", "0");
  await page.screenshot({ path: testInfo.outputPath("large-workloads.png") });
  // Pan the scene offscreen. The empty canvas stays clear, without the old grid.
  await page.locator("#world").evaluate((c) => {
    c.dispatchEvent(
      new WheelEvent("wheel", {
        deltaY: 10000,
        clientX: 700,
        clientY: 500,
        bubbles: true,
        cancelable: true,
      }),
    );
    for (let i = 0; i < 100; i++)
      c.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
      );
  });
  const cornersAreClear = async () => {
    const counts = await page
      .locator("#world")
      .evaluate((c: HTMLCanvasElement) => {
        const ctx = c.getContext("2d")!;
        return [
          [0, 0],
          [c.width - 100, 0],
          [0, c.height - 100],
          [c.width - 100, c.height - 100],
        ].map(([x, y]) => {
          const pixels = ctx.getImageData(x, y, 100, 100).data;
          let painted = 0;
          for (let i = 3; i < pixels.length; i += 4)
            if (pixels[i] > 0) painted++;
          return painted;
        });
      });
    counts.forEach((n) => expect(n).toBe(0));
  };
  await cornersAreClear();
  await page.locator("#rotate").click();
  await page.waitForTimeout(50);
  await cornersAreClear();
  await page.locator("#top").click();
  await page.waitForTimeout(50);
  await cornersAreClear();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(100);
  await cornersAreClear();
});

test("level morph is visible, reversible, finite and respects motion controls", async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await enable(page);
  const scene = page.locator(".spatial-view");
  await page.waitForTimeout(450);
  const zoomTo = async (zoom: number) =>
    page.locator("#world").evaluate((canvas, target) => {
      const current =
        parseFloat(
          document.querySelector(".spatial-view #zoom")!.textContent!,
        ) / 100;
      const rect = canvas.getBoundingClientRect();
      canvas.dispatchEvent(
        new WheelEvent("wheel", {
          deltaY: -Math.log(target / current) / 0.0015,
          clientX: rect.x + rect.width / 2,
          clientY: rect.y + rect.height * 0.49,
          cancelable: true,
        }),
      );
    }, zoom);
  await zoomTo(0.5);
  await expect(scene).toHaveAttribute("data-morph-state", "settled");
  await zoomTo(0.9);
  await expect(scene).toHaveAttribute("data-morph-state", "running");
  await page.waitForTimeout(140);
  const opening = Number(await scene.getAttribute("data-morph-expansion"));
  expect(opening).toBeGreaterThan(0);
  expect(opening).toBeLessThan(1);
  const before = await page
    .locator("#world")
    .evaluate((c: HTMLCanvasElement) => c.toDataURL());
  await page.screenshot({
    path: testInfo.outputPath("namespace-unfolding.png"),
  });
  await zoomTo(0.5);
  expect(
    Number(await scene.getAttribute("data-morph-expansion")),
  ).toBeGreaterThan(0);
  await expect(scene).toHaveAttribute("data-morph-state", "settled");
  await expect(scene).toHaveAttribute("data-visible-nodes", "0");
  await zoomTo(1.6);
  await expect(scene).toHaveAttribute("data-morph-state", "running");
  await expect(scene).toHaveAttribute("data-morph-state", "settled");
  expect(
    await page
      .locator("#world")
      .evaluate((c: HTMLCanvasElement) => c.toDataURL()),
  ).not.toBe(before);
  const settled = await page
    .locator("#world")
    .evaluate((c: HTMLCanvasElement) => c.toDataURL());
  await page.waitForTimeout(150);
  expect(
    await page
      .locator("#world")
      .evaluate((c: HTMLCanvasElement) => c.toDataURL()),
  ).toBe(settled);
  await zoomTo(0.5);
  await expect(scene).toHaveAttribute("data-morph-state", "running");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(scene).toHaveAttribute("data-morph-state", "settled");
  await expect(scene).toHaveAttribute("data-morph-expansion", "0.0000");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.locator("#motion").click();
  await zoomTo(0.9);
  await expect(scene).toHaveAttribute("data-morph-state", "settled");
  await expect(scene).toHaveAttribute("data-morph-expansion", "1.0000");
  await page.locator("#motion").click();
  await zoomTo(0.5);
  await expect(scene).toHaveAttribute("data-morph-state", "running");
  const detached = await scene.elementHandle();
  await page.locator('.spatial-global-nav [data-target="workloads"]').click();
  const stopped = await detached!.getAttribute("data-morph-expansion");
  await page.waitForTimeout(150);
  expect(await detached!.getAttribute("data-morph-expansion")).toBe(stopped);
  expect(errors).toEqual([]);
});

test("mock workspace preserves selection and world focus across views, reload and global navigation", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?view=top");
  const scene = page.locator(".spatial-view");
  await expect(scene).toHaveAttribute("data-view-mode", "top");
  await select(page);
  const selected = await scene.getAttribute("data-selected");
  await expect(page.locator("#zoom")).toHaveText("155%");
  const camera = () =>
    scene.getAttribute("data-camera").then((v) => JSON.parse(v!));
  const center = (c: any) => {
    const x = -c.px / c.zoom,
      z = -c.py / (c.zoom * Math.sin(c.tilt));
    return [
      x * Math.cos(c.angle) + z * Math.sin(c.angle),
      -x * Math.sin(c.angle) + z * Math.cos(c.angle),
    ];
  };
  const before = await camera();
  await page.locator("#spatial").click();
  await expect(scene).toHaveAttribute("data-view-mode", "spatial");
  const after = await camera();
  center(after).forEach((n, i) => expect(n).toBeCloseTo(center(before)[i], 5));
  expect(after.zoom).toBe(before.zoom);
  await expect(scene).toHaveAttribute("data-selected", selected!);
  await page.locator("#top").click();
  await expect(scene).toHaveAttribute("data-view-mode", "top");
  await page.reload();
  await expect(scene).toHaveAttribute("data-selected", selected!);
  await expect(scene).toHaveAttribute("data-view-mode", "top");
  center(await camera()).forEach((n, i) =>
    expect(n).toBeCloseTo(center(before)[i], 5),
  );
  await page.getByRole("button", { name: "Clear selection" }).click();
  await page.locator('[data-family="Network"]').click();
  await expect(page.locator('[data-family="Network"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(Number(await scene.getAttribute("data-visible-nodes"))).toBeLessThan(
    44,
  );
  await page.locator('[data-family="Network"]').click();
  await select(page);
  await page
    .locator(".spatial-global-nav")
    .getByRole("button", { name: "Advisor", exact: true })
    .click();
  await expect(page.locator('[data-section="advisor"]')).toBeVisible();
  await page
    .locator(".app-header")
    .getByRole("button", { name: "Explore", exact: true })
    .click();
  await expect(scene).toHaveAttribute("data-selected", selected!);
  await expect(page.locator("#inspector.selected")).toBeVisible();
  const canvas = (await page.locator("#world").boundingBox())!;
  const nav = (await page.locator(".spatial-view .left").boundingBox())!;
  const inspector = (await page.locator("#inspector").boundingBox())!;
  expect(canvas.x).toBeGreaterThanOrEqual(nav.x + nav.width);
  expect(canvas.x + canvas.width).toBeLessThanOrEqual(inspector.x);
  expect(inspector.y + inspector.height).toBeLessThanOrEqual(1000);
  await page.setViewportSize({ width: 390, height: 844 });
  const nodeWatch = await page
    .locator(".spatial-global-nav")
    .getByRole("button", { name: "Node watch", exact: true })
    .boundingBox();
  expect(nodeWatch!.x + nodeWatch!.width).toBeLessThanOrEqual(390);
  await expect
    .poll(async () =>
      page.locator("#world").evaluate((e) => e.getBoundingClientRect().bottom),
    )
    .toBeLessThanOrEqual(500);
  await expect
    .poll(async () => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(390);
});

for (const width of [1440, 390]) {
  test(`Explore light theme matches workspace and preserves exploration at ${width}px`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() => {
      if (!localStorage.getItem("teleskope.theme"))
        localStorage.setItem("teleskope.theme", "dark");
    });
    await page.goto("/");
    const scene = page.locator(".spatial-view");
    if (width < 760) await page.locator("#mobile-nav").click();
    await select(page);
    await page.locator('[data-detail="config"]').click();
    const selection = await scene.getAttribute("data-selected");
    const camera = await scene.getAttribute("data-camera");
    const before = await page
      .locator("#world")
      .evaluate((c: HTMLCanvasElement) => c.toDataURL());
    await page.locator(".workspace-actions summary").click();
    await page.locator("#themeToggle").click();
    await expect(scene).toHaveAttribute("data-theme", "light");
    await expect(page.locator(".spatial-shell")).toHaveCSS(
      "background-color",
      "rgb(245, 248, 250)",
    );
    await expect(page.locator("#inspector")).toHaveCSS(
      "background-color",
      "rgb(255, 255, 255)",
    );
    await expect(page.locator("#inspector")).toHaveCSS(
      "color",
      "rgb(37, 57, 68)",
    );
    await expect(page.locator('[data-detail="config"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(await scene.getAttribute("data-camera")).toBe(camera);
    expect(await scene.getAttribute("data-selected")).toBe(selection);
    expect(
      await page
        .locator("#world")
        .evaluate((c: HTMLCanvasElement) => c.toDataURL()),
    ).not.toBe(before);
    await page.locator(".workspace-actions summary").click();
    await page.screenshot({
      path: testInfo.outputPath("explore-light-top.png"),
    });
    await page.locator("#spatial").click();
    await expect(scene).toHaveAttribute("data-view-mode", "spatial");
    await page.screenshot({
      path: testInfo.outputPath("explore-light-spatial.png"),
    });
    await page.locator('.spatial-global-nav [data-target="workloads"]').click();
    await expect(page.locator(".workspace-ui")).toHaveCSS(
      "color",
      "rgb(37, 57, 68)",
    );
    await page.locator('.app-header [data-target="overview"]').click();
    await page.reload();
    await expect(scene).toHaveAttribute("data-theme", "light");
    await expect(scene).toHaveAttribute("data-selected", selection!);
    await page.locator(".workspace-actions summary").click();
    await page.locator("#themeToggle").click();
    await expect(scene).toHaveAttribute("data-theme", "dark");
    await expect(page.locator("#inspector")).toHaveCSS(
      "background-color",
      "rgb(16, 23, 30)",
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  });
}
