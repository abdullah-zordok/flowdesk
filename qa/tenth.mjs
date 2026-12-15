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
      path: resolve("qa", "round10", name + ".png"),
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

  const mode = process.argv[2] ?? "final";
  const capacity = async (p, i, h) => {
    const slot = p.locator('[data-cell="1-' + i + '"]');
    await slot.click();
    await press(p, "Edit availability");
    await p.getByLabel("Available hours").fill(String(h));
    await press(p, "Save");
    await p.locator("dialog").waitFor({ state: "hidden" });
    await slot.filter({ hasText: "/ " + h + "h" }).waitFor();
  };
  await a.goto("/");
  await press(a, "EN");
  await press(a, "Calendar");
  await press(a, "Workload");
  await press(a, "Next week");
  await capacity(a, 0, 3);
  await capacity(a, 1, 5);
  await press(a, "Projects");
  await a.locator(".record").filter({ hasText: "Product launch" }).click();
  await a.locator(".scopeLink").click();
  const fill = (label, text) => a.getByLabel(label, { exact: true }).fill(text);
  await fill(
    "Change description",
    "Adapt the checkout for tablet and keyboard navigation.",
  );
  await press(a, "Record request");
  await fill("New deliverable", "Accessible checkout");
  await fill("Task 1", "Adapt the checkout");
  await fill("Hours 1", "8");
  await fill("Additional cost (SAR)", "320");
  await fill("Manager note", "PRIVATE_SPLIT");
  await press(a, "Review workload");
  if (mode === "before") {
    await capture(a, "before", 1440);
    console.log(
      await a.locator(".effectStatus").innerText(),
      await a.locator(".planFocus").innerText(),
    );
  } else {
    await a.setViewportSize({ width: 360, height: 820 });
    await btn(a, "Split across days").tap();
    const remaining = a.locator(".partRemaining");
    const value = async (i) =>
      a.getByLabel("Day hours " + i, { exact: true }).inputValue();
    assert.equal(await value(1), "3");
    assert.equal(await value(2), "5");
    await fill("Day hours 1", "3.25");
    await see(a, ".partRemaining", "Excess");
    assert.equal(await a.locator(".fitSummary").count(), 0);
    await fill("Day hours 1", "3");
    await fill("Day hours 2", "4.75");
    await see(a, ".partRemaining", "0.25h");
    await press(a, "Fill remaining");
    assert.equal(await value(2), "5");
    await fill("Day 1", "2026-12-21");
    await see(a, ".effectStatus", "different date");
    assert.equal(await a.locator(".fitSummary").count(), 0);
    await fill("Day 1", "2026-12-20");
    await press(a, "Remove split");
    assert.equal(await remaining.count(), 0);
    await press(a, "Split across days");
    await press(a, "عربي");
    await see(a, ".partRemaining", "المتبقي");
    await press(a, "EN");
    await press(a, "Save private draft");
    await a.locator(".draftInfo").waitFor();
    await a.goBack();
    await a.locator(".scopeLink").waitFor();
    await a.goForward();
    await a.reload();
    await a.locator(".draftInfo").waitFor();
    await press(a, "Review workload");
    assert.equal(await value(1), "3");
    assert.equal(await value(2), "5");
    await b.goto("/workload?date=2026-12-21");
    await capacity(b, 1, 4);
    await btn(a, "Refresh workload").waitFor();
    await press(a, "Refresh workload");
    await see(a, ".effectStatus", "1h over");
    await press(a, "Auto-fill");
    await see(a, ".partRemaining", "1h");
    await see(a, ".splitReason", "1h still unallocated");
    await see(a, ".slotRange", "20 Dec – 21 Dec");
    await press(a, "Back to fields");
    assert.ok(await btn(a, "Publish to local portal").isDisabled());
    await press(a, "Review workload");
    if (mode === "final") await capture(a, "edge-fixed", 360);
    console.log("Reduced capacity", await a.locator(".teamEffect").innerText());
    await capacity(b, 1, 5);
    await press(a, "Refresh workload");
    await press(a, "Auto-fill");
    await see(a, ".effectStatus", "Tasks fit");
    assert.equal(await value(2), "5");
    if (mode === "final") {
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
      await press(a, "EN");
      await a.setViewportSize({ width: 1440, height: 900 });
      await btn(a, "Continue to proposal").focus();
      await a.keyboard.press("Enter");
      await press(a, "Publish to local portal");
      await btn(a, "Revise proposal").waitFor();
      await c.goto(pub);
      await c.getByLabel("Decision comment").fill("Only one checkout task");
      assert.equal(
        await c.locator(".splitEditor,.teamEffect,.slotRange").count(),
        0,
      );
      assert.doesNotMatch(
        await c.locator("body").innerText(),
        /PRIVATE_SPLIT|Omar Hasan|20 Dec|Day hours/,
      );
      await capacity(b, 0, 2);
      await see(c, ".scopeReview", "new version");
      assert.ok(await btn(c, "Approve V1").isDisabled());
      await capacity(b, 0, 3);
      await btn(c, "Approve V1").click();
      await c.locator(".scopeVerdict").waitFor();
      await c.reload();
      await c.locator(".scopeVerdict").waitFor();
      await press(a, "Refresh record");
      await a.locator(".scopeVerdict .outline").first().click();
      await a.locator(".linkedWeek").waitFor();
      assert.equal(await a.locator(".linkedCell").count(), 2);
      await see(a, '[data-cell="1-0"]', "3 / 3h");
      await see(a, '[data-cell="1-1"]', "5 / 5h");
      await capture(a, "after", 1440);
      await a.setViewportSize({ width: 390, height: 844 });
      await a.locator('[data-cell="1-0"]').tap();
      await see(a, ".partTrail", "One task");
      await capture(a, "day-detail", 390);
      await a.keyboard.press("Escape");
      await c.goto("/portal/5");
      await c.locator(".task").first().waitFor();
      assert.equal(await c.locator(".task").count(), 5);
      assert.equal(
        await c
          .locator(".task")
          .filter({ hasText: "Adapt the checkout" })
          .count(),
        1,
      );
      assert.doesNotMatch(
        await c.locator("body").innerText(),
        /PRIVATE_SPLIT|Omar Hasan|20 Dec/,
      );
      await b.goto("/time?week=2026-12-20");
      await see(b, '[data-source="5-4"]', "08:00:00");
      assert.equal(await b.locator('[data-source="5-4"]').count(), 1);
      await b.goto("/projects/5");
      await b.locator(".workTable").waitFor();
      assert.equal(await b.locator(".workTable .task").count(), 5);
      await b.locator(".scopeLink").click();
      await see(b, ".scopeVerdict", "Only one checkout task");
    }
  }
  assert.deepEqual(errors, []);
  console.log("Round 10", mode, "passed");
} finally {
  console.log(errors);
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
