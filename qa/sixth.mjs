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
      path: resolve("qa", "round6", name + ".png"),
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
  const p = team;
  await p.goto("/today");
  await p.locator(".nextWork").waitFor();
  const brand = async (name, w) => {
    await capture(p, name, w);
    assert.ok(
      await p
        .locator(".brand img")
        .evaluate(
          (el) =>
            el.naturalWidth > 0 &&
            el.clientWidth >= 19 &&
            getComputedStyle(el).transform === "none",
        ),
    );
    assert.equal(
      await p.getByRole("button", { name: "FlowDesk", exact: true }).count(),
      1,
    );
    assert.equal(
      await p.locator("link[rel=icon]").getAttribute("href"),
      "/brand/favicon.svg",
    );
  };
  for (const w of [1440, 768, 390, 360]) await brand("home-ar-" + w, w);
  await press(p, "EN");
  for (const w of [360, 390, 768, 1440])
    await brand(
      w === 1440 ? "desktop" : w === 390 ? "mobile" : "home-en-" + w,
      w,
    );
  await press(p, "Open task");
  await btn(p, "Start timer").waitFor();
  assert.match(p.url(), /task=5-0/);
  await peer.goto("/time?task=0-0");
  await btn(peer, "Start timer").waitFor();
  await Promise.all(
    [p, peer].map((page) =>
      btn(page, "Start timer").evaluate((b) => b.click()),
    ),
  );
  await p.waitForTimeout(1700);
  const winner = (await btn(p, "Pause").count()) ? p : peer;
  const loser = winner === p ? peer : p;
  await btn(loser, "View open timer").waitFor();
  await winner.reload();
  await press(winner, "Pause");
  await btn(winner, "Resume").waitFor();
  await winner.reload();
  await press(winner, "Resume");
  await btn(winner, "Pause").waitFor();
  await press(winner, "Stop & save");
  await winner.locator(".entries article").waitFor();
  await p.goto("/projects/5");
  await p.locator(".workTable .timeLink").first().click();
  await p.getByLabel("Minutes", { exact: true }).fill("190");
  await p.getByLabel("Internal note").fill("Discovery workshop");
  await press(p, "Log time");
  await see(p, ".entries", "Discovery workshop");
  await p
    .locator(".entries article")
    .first()
    .getByRole("button", { name: "Edit", exact: true })
    .click();
  await p.getByLabel("Minutes", { exact: true }).fill("210");
  await press(p, "Save changes");
  await see(p, ".entries", "03:30:00");
  await p.getByLabel("Minutes", { exact: true }).fill("210");
  await p.getByLabel("Internal note").fill("Discovery workshop");
  await press(p, "Log time");
  await p.getByRole("alert").waitFor();
  await p.reload();
  await press(p, "Start timer");
  await btn(p, "Pause").waitFor();
  await p.waitForTimeout(3100);
  await capture(p, "feature", 1440);
  await capture(p, "feature-tablet", 768);
  await capture(p, "feature-mobile", 390);
  await capture(p, "feature-360", 360);
  await btn(p, "Pause").tap();
  await btn(p, "Resume").waitFor();
  await press(p, "Stop & save");
  await btn(p, "Start timer").waitFor();
  await p
    .locator(".entries article")
    .first()
    .getByRole("button", { name: "Review this week" })
    .click();
  const source = p.locator('[data-source="5-0"]');
  await source.waitFor();
  assert.match(await source.innerText(), /\+00:30:/);
  await capture(p, "result", 1440);
  await source.click();
  await see(p, ".entries", "Discovery workshop");
  await press(p, "عربي");
  assert.doesNotMatch(await p.locator(".statusLine").innerText(),/Saved/);
  for (const w of [1440, 768, 390, 360])
    await capture(p, w === 1440 ? "arabic" : "timer-ar-" + w, w);
  await press(p, "مراجعة الأسبوع");
  await p.locator(".biggest").waitFor();
  await capture(p, "result-ar-360", 360);
  await p.locator(".biggest").tap();
  await see(p, ".entries", "Discovery workshop");
  await p.getByLabel("الدقائق", { exact: true }).fill("15");
  await p.getByLabel("ملاحظة داخلية").fill("مراجعة النطاق");
  await press(p, "تسجيل الوقت");
  await see(p, ".entries", "مراجعة النطاق");
  await client.goto("/portal/5");
  await client.locator(".task").first().waitFor();
  assert.doesNotMatch(
    await client.locator("body").innerText(),
    /Discovery workshop|Task timer|Time log|سجل الوقت/,
  );
  assert.equal(
    await client.locator(".timeLink,.entries,.clockPanel").count(),
    0,
  );
  await p.goto("/time?task=6-0");
  await see(p, ".timePage", "مهمة مغلقة");
  assert.equal(await p.locator(".timeForm").count(), 0);
  await p.goto("/portal/3");
  await p.locator(".paperMark").first().waitFor({ state: "attached" });
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.locator(".paperMark").first().waitFor();
  assert.ok(
    await p
      .locator(".paperMark")
      .first()
      .evaluate((x) => x.naturalWidth > 0),
  );
  await capture(p, "mark-light", 1440);
  assert.deepEqual(errors, []);
  console.log("Round 6 passed");
} finally {
  console.log(errors);
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}


