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
      path: resolve("qa", "round7", name + ".png"),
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
  await a.goto("/projects/5");
  await press(a, "EN");
  await a.locator(".scopeLink").click();
  await c.goto("/portal/5");
  await c.locator(".scopeLink").click();
  await c
    .getByLabel("Change description")
    .fill("Add a bilingual launch guide for the support team.");
  await press(c, "Record request");
  await see(c, ".scopeBody", "Waiting for a manager");
  await press(a, "Refresh record");
  const fill = (label, value) =>
    a.getByLabel(label, { exact: true }).fill(value);
  await fill("New deliverable", "Bilingual launch guide");
  await fill("Task 1", "Write the launch checklist");
  await fill("Hours 1", "3");
  await press(a, "Add task");
  await fill("Task 2", "Review the Arabic edition");
  await fill("Hours 2", "2");
  await fill("Additional cost (SAR)", "750");
  await fill("Manager note", "PRIVATE_SCOPE");
  await capture(a, "editor", 1440);
  await press(a, "Publish to local portal");
  await btn(a, "Revise proposal").waitFor();
  await press(c, "Refresh record");
  await btn(c, "Approve V1").waitFor();
  await c.getByLabel("Decision comment").fill("old");
  await press(a, "Revise proposal");
  await fill("Additional cost (SAR)", "650");
  await press(a, "Publish to local portal");
  await btn(a, "Revise proposal").waitFor();
  await btn(c, "Refresh record").waitFor();
  assert.ok(await btn(c, "Approve V1").isDisabled());
  await press(c, "Refresh record");
  await btn(c, "Approve V2").waitFor();
  assert.doesNotMatch(
    await c.locator("body").innerText(),
    /PRIVATE_SCOPE|Timer|Manager note/,
  );
  await capture(c, "desktop", 1440);
  await capture(c, "tablet", 768);
  await capture(c, "mobile", 390);
  await capture(c, "compact", 360);
  await c.getByLabel("Decision comment").fill("Please narrow the deliverable.");
  await btn(c, "Decline V2").tap();
  await see(c, ".scopeVerdict", "declined");
  await c.reload();
  await see(c, ".scopeVerdict", "Plan unchanged");
  await b.goto("/portal/5");
  await b.locator(".task").first().waitFor();
  assert.equal(await b.locator(".task").count(), 4);
  await press(a, "Refresh record");
  await press(a, "New request");
  await fill(
    "Change description",
    "Prepare a short handoff guide with a launch checklist.",
  );
  await press(a, "Record request");
  await fill("New deliverable", "Launch handoff guide");
  await fill("Task 1", "Draft the handoff guide");
  await fill("Hours 1", "3");
  await press(a, "Add task");
  await fill("Task 2", "Validate the launch checklist");
  await fill("Hours 2", "1.5");
  await fill("Additional cost (SAR)", "480");
  await press(a, "Publish to local portal");
  await btn(a, "Revise proposal").waitFor();
  await b.locator(".scopeLink").click();
  await b.getByLabel("Decision comment").fill("Duplicate");
  await press(c, "Refresh record");
  await btn(c, "Approve V1").waitFor();
  await c.getByLabel("Decision comment").fill("Approved for the launch team.");
  await capture(c, "feature", 1440);
  await capture(c, "feature-mobile", 390);
  await press(c, "عربي");
  await c
    .getByLabel("تعليق القرار")
    .fill("نعتمد الدليل وقائمة التحقق لفريق الإطلاق.");
  for (const w of [1440, 768, 390, 360]) await capture(c, "mixed-" + w, w);
  await btn(c, "اعتماد V1").focus();
  await c.keyboard.press("Enter");
  await see(c, ".scopeVerdict", "ملحق");
  await btn(b, "Refresh record").waitFor();
  assert.ok(await btn(b, "Approve V1").isDisabled());
  await c.reload();
  await see(c, ".scopeVerdict", "ملحق");
  await capture(c, "result-mobile", 390);
  await press(c, "EN");
  await capture(c, "result", 1440);
  await c.goto("/portal/5");
  await c.locator(".task").first().waitFor();
  assert.equal(await c.locator(".task").count(), 6);
  assert.equal(
    await c
      .locator(".task")
      .filter({ hasText: "Draft the handoff guide" })
      .count(),
    1,
  );
  assert.doesNotMatch(await c.locator("body").innerText(), /PRIVATE_SCOPE/);
  await a.goto("/projects/5");
  await a.locator(".workTable").waitFor();
  assert.equal(await a.locator(".workTable .task").count(), 6);
  assert.equal(
    await a
      .locator(".workTable .task")
      .last()
      .locator("select:enabled")
      .count(),
    0,
  );
  await capture(a, "project", 1440);
  await press(c, "عربي");
  await a.goto("/projects/6?scope=latest");
  await fill(
    "وصف التغيير",
    "نحتاج إلى نسخة مختصرة من دليل الهوية تناسب فرق التسويق.",
  );
  await press(a, "تسجيل الطلب");
  await fill("المخرج الإضافي", "دليل استخدام الهوية");
  await fill("المهمة 1", "إعداد أمثلة تطبيقية للشعار");
  await fill("ساعات 1", "3");
  await press(a, "إضافة مهمة");
  await fill("المهمة 2", "تدقيق النسخة النهائية");
  await fill("ساعات 2", "1.5");
  await fill("التكلفة الإضافية بالريال", "480");
  await capture(a, "editor-ar-390", 390);
  await press(a, "إتاحة للعميل");
  await btn(a, "إعداد نسخة جديدة").waitFor();
  await c.goto("/portal/6?scope=latest");
  await press(c, "انتقل إلى القرار");
  assert.equal(
    await c.evaluate(() => document.activeElement.id),
    "scopeComment",
  );
  await c
    .getByLabel("تعليق القرار")
    .fill("نعتمد الدليل الإضافي والموعد المقترح.");
  for (const w of [1440, 768, 390, 360])
    await capture(c, w === 1440 ? "arabic" : "arabic-" + w, w);
  await btn(c, "اعتماد V1").tap();
  await see(c, ".scopeVerdict", "ملحق");
  await capture(c, "accepted-ar", 390);
  assert.deepEqual(errors, []);
  console.log("Round 7 passed");
} finally {
  console.log(errors);
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
