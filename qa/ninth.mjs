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
    reducedMotion: "reduce",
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
      path: resolve("qa", "round9", name + ".png"),
      fullPage: !(await page.locator("dialog[open]").count()),
      animations: "disabled",
    });
  };

  await ctx.addInitScript(
    (shift) => {
      const original = Date.now.bind(Date);
      Date.now = () => original() + shift;
    },
    Date.parse("2026-12-12T09:00:00Z") - Date.now(),
  );

  const a = team,
    c = client,
    b = peer,
    url = "/projects/5?scope=latest",
    pub = "/portal/5?scope=latest";
  await a.goto("/projects/5");
  await press(a, "EN");
  await a.locator(".scopeLink").click();
  const fill = (label, text) => a.getByLabel(label, { exact: true }).fill(text);
  await fill(
    "Change description",
    "Prepare a tablet layout and a short accessibility review.",
  );
  await press(a, "Record request");
  await fill("New deliverable", "Tablet layout");
  await fill("Task 1", "Adapt the interface");
  await fill("Hours 1", "4");
  await press(a, "Add task");
  await fill("Task 2", "Check accessibility");
  await fill("Hours 2", "4");
  await fill("Additional cost (SAR)", "320");
  await fill("Manager note", "PRIVATE_SCHEDULE");
  await b.goto(url);
  await btn(b, "Save private draft").waitFor();
  await press(a, "Save private draft");
  await a.locator(".draftInfo").waitFor();
  await btn(b, "Refresh record").waitFor();
  assert.ok(await btn(b, "Save private draft").isDisabled());
  await a.reload();
  await a.locator(".draftInfo").waitFor();
  assert.equal(
    await a.getByLabel("Task 2", { exact: true }).inputValue(),
    "Check accessibility",
  );
  await c.goto(pub);
  await see(c, ".scopeBody", "Waiting for a manager");
  assert.doesNotMatch(
    await c.locator("body").innerText(),
    /PRIVATE_SCHEDULE|Check accessibility|draft saved/,
  );
  await press(a, "Review workload");
  await see(a, ".effectStatus", "1h over");
  const shots = async (prefix) => {
    for (const [w, n] of [
      [1440, "desktop"],
      [768, "tablet"],
      [390, "mobile"],
      [360, "360"],
    ])
      await capture(a, prefix + n, w);
  };
  await shots("");
  await press(a, "عربي");
  await shots("ar-");
  await btn(a, "معاينة الاقتراح").tap();
  await see(a, ".effectStatus", "يمكن جدولة المهام");
  await capture(a, "arabic", 390);
  await press(a, "تراجع عن المعاينة");
  await press(a, "EN");
  await btn(a, "Preview suggestion").focus();
  await a.keyboard.press("Enter");
  await see(a, ".effectStatus", "Tasks fit");
  await capture(a, "feature", 1440);
  await capture(a, "feature-mobile", 390);
  await press(a, "Continue to proposal");
  await press(a, "Publish to local portal");
  await btn(a, "Revise proposal").waitFor();
  await c.reload();
  await c.getByLabel("Decision comment").fill("Old schedule");
  assert.equal(
    await c
      .locator(".teamEffect,.slotControls,.planSuggestion,.draftInfo")
      .count(),
    0,
  );
  assert.doesNotMatch(
    await c.locator("body").innerText(),
    /PRIVATE_SCHEDULE|Omar Hasan|Sara Ali|Lina Saad/,
  );
  await b.goto("/workload?date=2026-12-21");
  await b.locator('[data-cell="1-1"]').click();
  await see(b, "dialog", "No tasks");
  await press(b, "Edit availability");
  await b.getByLabel("Available hours").fill("5");
  await press(b, "Save");
  await b.locator(".loadUndo").waitFor();
  await see(c, ".scopeReview", "new version");
  assert.ok(await btn(c, "Approve V1").isDisabled());
  await press(a, "Revise proposal");
  await press(a, "Publish to local portal");
  await btn(a, "Revise proposal").waitFor();
  await press(c, "Refresh record");
  await c.getByLabel("Decision comment").fill("Schedule accepted");
  await press(c, "Approve V2");
  await see(c, ".scopeVerdict", "Schedule accepted");
  await press(a, "Refresh record");
  await a.locator(".scopeVerdict .outline").first().click();
  await a.locator(".linkedWeek").waitFor();
  assert.equal(await a.locator(".linkedCell").count(), 2);
  await capture(a, "result", 1440);
  await a.reload();
  await a.locator(".linkedWeek").waitFor();
  await capture(a, "result-mobile", 390);
  await press(a, "Back to amendment");
  await see(a, ".scopeVerdict", "Schedule accepted");
  await b.goto("/projects/5");
  await b.locator(".workTable").waitFor();
  assert.equal(await b.locator(".workTable .task").count(), 6);
  await c.goto("/portal/5");
  await c.locator(".task").first().waitFor();
  assert.equal(await c.locator(".task").count(), 6);
  assert.equal(await c.locator(".teamEffect,.linkedWeek").count(), 0);
  assert.deepEqual(errors, []);
  console.log("Round 9 passed");
} finally {
  console.log(errors);
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
