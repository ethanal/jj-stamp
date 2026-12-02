// Run with npx tsx tests/diff-scrollbar.e2e.ts.
import assert from "node:assert/strict";
import { expect } from "@playwright/test";
import { createBrowserFixture } from "./browser-fixture.ts";

await using resources = new AsyncDisposableStack();
const { page, url, errors, close } = await createBrowserFixture({
  entry: "/tests/diff-runtime.fixture.tsx",
  viewport: { width: 1200, height: 750 },
  classicScrollbars: true,
});
resources.defer(close);
await page.goto(`${url}?font`);

const viewer = page.locator(".viewer-scroll");
const pane = page.locator("[data-code]");
const additionLine = (line: number) =>
  page.locator(`[data-line="${line}"][data-line-type="change-addition"]`);
const overflows = () =>
  pane.evaluate((node) => node.scrollWidth > node.clientWidth);
const heights = () =>
  viewer.evaluate((viewport) => {
    const diff = viewport.querySelector("diffs-container")!;
    const code = diff.shadowRoot!.querySelector<HTMLElement>("[data-code]")!;
    return {
      scrollbar: code.offsetHeight - code.clientHeight,
      diff: diff.getBoundingClientRect().height,
      viewer: viewport.scrollHeight,
    };
  });

// The last wide line is rendered just before the bottom, but not at the
// bottom itself. Dropping it must not remove the scrollbar's reservation.
await expect(pane).toBeVisible();
await viewer.evaluate((node) => {
  node.scrollTop = node.scrollHeight - node.clientHeight - 3400;
});
await expect(additionLine(810)).toBeInViewport();
await expect.poll(overflows).toBe(true);
const wideHeights = await heights();
assert(wideHeights.scrollbar > 0, "test requires a classic scrollbar");

await page.getByRole("button", { name: "Bottom" }).click();
await expect(additionLine(1190)).toBeInViewport();
await expect(additionLine(810)).toHaveCount(0);
await expect.poll(overflows).toBe(false);
assert.deepEqual(
  await heights(),
  wideHeights,
  "diff and viewer heights must not change when the virtual rows fit",
);
await expect
  .poll(() =>
    viewer.evaluate(
      (node) => node.scrollHeight - node.clientHeight - node.scrollTop,
    ),
  )
  .toBe(0);
assert.deepEqual(errors, []);
console.log("Virtualized diff height stays stable at the bottom.");
