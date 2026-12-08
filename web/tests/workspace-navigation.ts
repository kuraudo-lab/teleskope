import { type Page } from "@playwright/test";
export async function navigate(page: Page, id: string) {
  if (await page.locator(".workspace-ui").count()) {
    const main = [
      "overview",
      "workloads",
      "advisor",
      "eks-node-watch",
      "eks",
    ].includes(id);
    if (main) {
      await page.locator(`.app-header [data-target="${id}"]`).click();
      return;
    }
    await page
      .locator(
        `.app-header [data-target="${id.startsWith("eks") ? "eks" : "workloads"}"]`,
      )
      .click();
    const target = page.locator(`.navigator [data-target="${id}"]`);
    if (!(await target.isVisible()))
      await page.getByRole("button", { name: "Browse workspace" }).click();
    await target.click();
  } else {
    if (["overview", "advisor"].includes(id))
      await page.locator(`[data-target="${id}"]`).click();
    else {
      await page
        .getByRole("button", {
          name: id.startsWith("eks") ? "EKS" : "Kubernetes",
          exact: true,
        })
        .click();
      await page.locator(`[data-target="${id}"]`).click();
    }
  }
}
export async function actions(page: Page) {
  const menu = page.locator(".workspace-actions");
  if ((await menu.count()) && !((await menu.getAttribute("open")) !== null))
    await menu.locator("summary").first().click();
}
