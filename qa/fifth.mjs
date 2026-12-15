import { chromium } from "playwright";
import { startLocal } from "../local.mjs";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const { app: server, url: baseURL } = await startLocal();
let browser;
const errors = [];
try {
  const cached = resolve(
    process.env.LOCALAPPDATA || ".",
    "ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-win64/chrome-headless-shell.exe",
  );
  browser = await chromium.launch(
    existsSync(cached) ? { executablePath: cached } : {},
  );
  console.log("Chromium", browser.version());
  const ctx = await browser.newContext({
    baseURL,
    hasTouch: true,
    viewport: { width: 1440, height: 900 },
  });
  ctx.setDefaultTimeout(9000);
  ctx.on("page", (p) => {
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
  });
  await ctx.addInitScript(() => {
    window.metrics = { lcp: 0, cls: 0 };
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) window.metrics.lcp = e.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((list) => {
      for (const e of list.getEntries())
        if (!e.hadRecentInput) window.metrics.cls += e.value;
    }).observe({ type: "layout-shift", buffered: true });
  });

  const team = await ctx.newPage(),
    client = await ctx.newPage(),
    peer = await ctx.newPage();
  const btn = (page, name) =>
    page.getByRole("button", { name, exact: true }).first();
  const press = (page, name) => btn(page, name).click();
  const see = (page, selector, text) =>
    page.locator(selector).filter({ hasText: text }).first().waitFor();
  const capture = async (page, name, width) => {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 });
    await page.evaluate(() => document.fonts.ready);
    await page.mouse.move(2, 2);
    await page.waitForTimeout(330);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      name,
    );
    await page.screenshot({
      path: resolve("qa", "round5", name + ".png"),
      fullPage: !(await page.locator("dialog[open]").count()),
      animations: "disabled",
    });
  };

  // Pin demo time to the same Saturday in both tabs.
  await ctx.addInitScript(() => {
    Date.now = () => Date.parse("2026-12-12T09:00:00Z");
  });
  const a = team,
    b = peer;
  const at = (p, k) => p.locator('[data-cell="' + k + '"]');
  const plan = (p) => p.locator('[data-plan="0-0"]');
  await a.goto("/calendar");
  await press(a, "عبء الفريق");
  await at(a, "0-0").waitFor();
  await capture(a, "arabic", 1440);
  await capture(a, "tablet-ar", 768);
  await capture(a, "mobile", 390);
  await capture(a, "small-ar", 360);
  await at(a, "0-0").tap();
  await plan(a).waitFor();
  await a.keyboard.press("Escape");
  await at(a, "0-0").focus();
  await a.keyboard.press("Enter");
  await plan(a).click();
  await capture(a, "feature-mobile", 390);
  await a.keyboard.press("Escape");
  await press(a, "EN");
  await capture(a, "small-en", 360);
  await capture(a, "mobile-en", 390);
  await capture(a, "tablet", 768);
  await capture(a, "desktop", 1440);
  await b.goto("/workload");
  await at(b, "0-0").click();
  await plan(b).click();
  await at(a, "0-0").click();
  await plan(a).click();
  await a.getByLabel("Proposed owner").selectOption("2");
  await see(a, "dialog", "Not enough capacity");
  await a.getByLabel("Proposed owner").selectOption("1");
  await capture(a, "feature", 1440);
  await press(a, "Confirm move");
  await a.locator(".loadUndo").waitFor();
  await see(b, "dialog", "Cannot save");
  assert.ok(await btn(b, "Confirm move").isDisabled());
  await b.keyboard.press("Escape");
  await capture(a, "result", 1440);
  await press(a, "Undo");
  await at(b, "0-0").filter({ hasText: "2h over" }).waitFor();
  await at(a, "1-4").click();
  await see(a, "dialog", "No tasks");
  await press(a, "Edit availability");
  await a.getByLabel("Available hours").fill("3.5");
  await press(a, "Save");
  await at(a, "1-4").filter({ hasText: "3.5h free" }).waitFor();
  await press(a, "Undo");
  await at(a, "1-4").filter({ hasText: "Day off" }).waitFor();
  await press(a, "Next week");
  await press(a, "Previous week");
  await client.goto("/portal/5");
  await client.locator(".task").first().waitFor();
  const read = () => client.locator(".task").allTextContents();
  const orig = await read();
  await a.goto("/workload?date=" + "2026-12-15");
  const project = a.locator('[data-plan="5-1"]');
  for (let i = 0; i < 7; i++) {
    await at(a, "1-" + i).click();
    if (await project.count()) break;
    await a.keyboard.press("Escape");
  }
  await project.click();
  await a.getByLabel("Work date").fill("2026-12-13");
  await a.getByLabel("Proposed owner").selectOption("1");
  await press(a, "Confirm move");
  await a.locator(".loadUndo").waitFor();
  await client.reload();
  await client.locator(".task").first().waitFor();
  assert.deepEqual(await read(), orig);
  assert.doesNotMatch(
    await client.locator("body").innerText(),
    /Studio work|Workload|Brand guidelines|Available hours/,
  );
  assert.deepEqual(errors, []);
  console.log("Round 5 passed");
} finally {
  console.log(errors);
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
