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
      path: resolve("qa", "round8", name + ".png"),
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
    b = peer;
  const url = "/portal/5?scope=latest";
  await a.goto("/projects/5");
  await press(a, "EN");
  await a.locator(".scopeLink").click();
  const fill = (label, text) => a.getByLabel(label, { exact: true }).fill(text);
  const check = async (page, cost) => {
    await page.locator('[data-approved="' + cost + '"]').waitFor();
    assert.equal(
      await page.locator("[data-balance]").getAttribute("data-balance"),
      String(cost - 18000),
    );
    assert.doesNotMatch(
      await page.locator("body").innerText(),
      /PRIVATE_SCOPE|Manager note|Track time|TIMING_ONLY/,
    );
  };
  async function proposal(output, step, cost) {
    if (await btn(a, "New request").count()) await press(a, "New request");
    await fill("Change description", output);
    await press(a, "Record request");
    await fill("New deliverable", output);
    await fill("Task 1", step);
    await fill("Hours 1", "3");
    await fill("Additional cost (SAR)", cost);
    await fill("Manager note", "PRIVATE_SCOPE");
    if (await btn(a, "Publish to local portal").isDisabled())
      await press(a, "Preview suggestion");
    await press(a, "Publish to local portal");
    await btn(a, "Revise proposal").waitFor();
  }
  async function decision(yes, note) {
    await c.getByLabel("Decision comment").fill(note);
    const action = btn(c, yes ? "Approve V1" : "Decline V1");
    await action.focus();
    await c.keyboard.press("Enter");
    await see(c, ".scopeVerdict", note);
    await press(a, "Refresh record");
    await see(a, ".scopeVerdict", note);
  }
  await proposal("Launch checklist", "Verify publishing steps", "120");
  await c.goto(url);
  await check(c, 54000);
  await decision(true, "Checklist approved");
  await proposal("Campaign toolkit", "Prepare campaign files", "300");
  await c.goto(url);
  await b.goto(url);
  await b.getByLabel("Decision comment").fill("Outdated");
  await check(c, 66000);
  await decision(false, "Keep the existing campaign files");
  await c.reload();
  await check(c, 66000);
  await proposal("Arabic launch guide", "Review Arabic terminology", "240");
  await c.goto(url);
  await check(c, 66000);
  await btn(b, "Refresh record").waitFor();
  assert.ok(await btn(b, "Approve V1").isDisabled());
  assert.match(await c.locator(".contractPending").innerText(), /900/);
  await decision(true, "Guide approved for release");
  await c.reload();
  await check(c, 90000);
  assert.equal(await c.locator(".historyEntry").count(), 3);
  await see(c, '[data-request="3"]', "Amendment 2");
  await see(c, '[data-request="2"]', "Declined");
  await see(c, '[data-request="1"]', "Amendment 1");
  const shots = async (prefix) => {
    for (const [name, w] of [
      ["desktop", 1440],
      ["tablet", 768],
      ["mobile", 390],
      ["360", 360],
    ])
      await capture(c, prefix + name, w);
  };
  await shots("");
  await c.locator(".expandHistory").tap();
  await c.locator('[data-request="1"]').tap();
  await see(c, ".scopeVerdict", "Checklist approved");
  await c.locator(".archivedDiff > summary").tap();
  await see(c, ".scopeCompare", "660");
  await capture(c, "history-360", 360);
  await c.reload();
  await press(c, "عربي");
  await shots("ar-");
  await c.locator(".archivedDiff > summary").tap();
  await capture(c, "arabic", 390);
  await c.locator(".scopeCompare").waitFor();
  await c.setViewportSize({ width: 1440, height: 900 });
  await a.goto("/projects/5");
  await a.locator(".workTable").waitFor();
  for (let i = 1; i <= 6; i++) {
    await press(a, "إنهاء");
    await a.waitForFunction(
      (n) => document.querySelectorAll(".workTable .s2").length === n,
      i,
    );
  }
  for (let n = 1; n <= 3; n++) {
    await a.goto("/projects/5?review=" + n);
    await a
      .getByLabel("محتوى التسليم للعميل")
      .fill("محتوى التسليم للمرحلة " + n);
    await press(a, "إتاحة للمراجعة");
    await a.locator(".submitted").waitFor();
    await c.goto("/portal/5?review=" + n);
    await press(c, "اعتماد النسخة");
    await c.getByLabel("تعليق اختياري").fill("اكتمل الاستلام " + n);
    await press(c, "تأكيد الاعتماد");
    await see(a, ".responseBlock", "اكتمل الاستلام " + n);
  }
  await a.goto("/projects/5?scope=latest");
  await press(a, "EN");
  await proposal("Post-launch report", "Prepare the review report", "90");
  await c.goto(url);
  await check(c, 90000);
  await c
    .getByLabel("Decision comment")
    .fill("Include the post-launch review.");
  await c.locator(".contractPending").click();
  assert.equal(
    await c.getByLabel("Decision comment").inputValue(),
    "Include the post-launch review.",
  );
  await capture(c, "feature", 1440);
  await capture(c, "feature-mobile", 390);
  await decision(true, "Post-launch review approved");
  await c.reload();
  await check(c, 99000);
  await capture(c, "result", 1440);
  await c.goto("/portal/5");
  await c.locator(".phaseLinks").waitFor();
  assert.equal(await c.locator(".task").count(), 7);
  assert.equal(await c.locator(".phaseLinks .b3").count(), 3);
  await press(c, "عربي");
  await c.goto("/portal/6?scope=latest");
  await c
    .getByLabel("وصف التغيير")
    .fill("نحتاج إلى نسخة مختصرة من دليل الهوية لفريق التشغيل.");
  assert.equal(await c.locator(".originalDeal").count(), 1);
  await capture(c, "new-ar", 1440);
  await capture(c, "new-ar-360", 360);
  assert.deepEqual(errors, []);
  console.log("Round 8 passed");
} finally {
  console.log(errors);
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
