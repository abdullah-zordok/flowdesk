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
      path: resolve("qa", "round12", name + ".png"),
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
  for (const second of [false, true]) {
    if (second) {
      await capacity(a, 0, 6);
      await capacity(a, 1, 10);
      await press(a, "Back to amendment");
      await press(a, "New request");
    }
    const title = second ? "Keyboard navigation" : "Checkout review";
    await fill("Change description", title);
    await press(a, "Record request");
    await fill("New deliverable", title);
    await fill("Task 1", title);
    await fill("Hours 1", "8");
    await a.getByLabel("Start after").selectOption("3");
    await a.locator(".scopeFields select").last().selectOption("1");
    await fill("Delivery date", "2026-12-21");
    await fill("Additional cost (SAR)", "320");
    await fill("Manager note", "PRIVATE_SPLIT");
    await press(a, "Review workload");
    await press(a, "Split across days");
    await press(a, "Continue to proposal");
    await press(a, "Publish to local portal");
    await btn(a, "Revise proposal").waitFor();
    await c.goto(pub);
    await c.getByLabel("Decision comment").fill("Confirmed");
    await btn(c, "Approve V1").click();
    await c.locator(".scopeVerdict").waitFor();
    await c.reload();
    await c.locator(".scopeVerdict").waitFor();
    await press(a, "Refresh record");
    await a.locator(".scopeVerdict .outline").first().click();
    await a.locator(".linkedWeek").waitFor();
  }
  const sun = '[data-cell="1-0"]';
  const start = async () => {
    await a.locator(sun).tap();
    await press(a, "Edit availability");
    await fill("Available hours", "0");
  };
  await see(a, sun, "6 / 6h");
  await start();
  if (mode === "before") {
    await capture(a, "before", 1440);
    console.log(await a.locator("dialog").innerText());
    await press(a, "Save");
    await see(a, sun, "6 / 0h");
  } else {
    await a.setViewportSize({ width: 360, height: 844 });
    const review = () => btn(a, "Review load").tap();
    const close = async () => {
      await a.keyboard.press("Escape");
      await a.locator("dialog").waitFor({ state: "hidden" });
    };
    const mon = '[data-cell="1-1"]';
    await fill("Available hours", "-1");
    assert.ok(await btn(a, "Review load").isDisabled());
    await fill("Available hours", "0.1");
    assert.ok(await btn(a, "Review load").isDisabled());
    await btn(a, "Set day off").tap();
    await see(a, ".reviewEntry", "6h over");
    await review();
    await see(a, ".reliefGap", "6h over capacity");
    assert.ok(await btn(a, "Save & move 0h").isDisabled());
    await press(a, "Back");
    assert.equal(await a.getByLabel("Available hours").inputValue(), "0");
    await review();
    await press(a, "Save capacity only");
    await see(a, sun, "6 / 0h");
    await press(a, "Undo");
    await see(a, sun, "6 / 6h");
    await b.goto("/workload?date=2026-12-20");
    await capacity(b, 1, 14.25);
    await see(a, mon, "10 / 14.25h");
    const openReview = async () => {
      await start();
      await review();
    };
    await openReview();
    await see(a, ".reliefGap", "1.75h over capacity");
    await see(a, ".reliefTrip", "13 → 14.25 / 14.25h");
    if (mode === "edge") await capture(a, "edge", 360);
    if (mode === "final") await capture(a, "edge-fixed", 360);
    const first = a.getByRole("checkbox", { name: "Checkout review" });
    await first.tap();
    await see(a, ".reliefGap", "3h over capacity");
    assert.equal(await a.locator(".reliefTrip").count(), 1);
    await press(a, "Back");
    await review();
    assert.equal(
      await first.isChecked(),
      false,
      "Excluded task must remain excluded when revisiting review",
    );
    await first.tap();
    await see(a, ".reliefGap", "1.75h over capacity");
    await close();
    await press(a, "عربي");
    await a.locator(sun).tap();
    await press(a, "تعديل التوافر");
    await press(a, "تسجيل غياب");
    await press(a, "مراجعة الحمل");
    await see(a, ".reliefGap", "فوق السعة");
    await close();
    await press(a, "EN");
    await a.goBack();
    await a.locator(".scopeVerdict").waitFor();
    await a.goForward();
    await a.reload();
    await see(a, sun, "6 / 6h");
    await openReview();
    await capacity(b, 1, 16);
    await see(a, ".relief", "Plan changed");
    assert.ok(await btn(a, "Save & move 4.25h").isDisabled());
    await close();
    await openReview();
    await see(a, ".reliefOk", "Within capacity");
    if (mode === "final") {
      const shots = async (prefix) => {
        for (const [w, n] of [
          [1440, "desktop"],
          [768, "tablet"],
          [390, "mobile"],
          [360, "360"],
        ]) {
          await capture(a, prefix + n, w);
          assert.ok(
            await a
              .locator("dialog")
              .evaluate(
                (el) =>
                  el.scrollWidth <= el.clientWidth + 1 &&
                  el.querySelector(".primary").getBoundingClientRect().bottom <=
                    innerHeight,
              ),
          );
        }
      };
      await shots("");
      await close();
      await press(a, "عربي");
      await a.locator(sun).tap();
      await press(a, "تعديل التوافر");
      await press(a, "تسجيل غياب");
      await press(a, "مراجعة الحمل");
      await see(a, ".reliefOk", "ضمن السعة");
      await shots("ar-");
      await close();
      await press(a, "EN");
      await openReview();
    }
    await btn(a, "Save & move 6h").focus();
    await a.keyboard.press("Enter");
    await see(a, sun, "0 / 0h");
    await see(a, mon, "16 / 16h");
    if (mode === "final") await capture(a, "after", 1440);
    await press(a, "Undo");
    await see(a, sun, "6 / 6h");
    await see(a, mon, "10 / 16h");
    await openReview();
    await first.tap();
    await btn(a, "Save & move 3h").tap();
    await see(a, sun, "3 / 0h");
    await see(a, mon, "13 / 16h");
    await a.reload();
    await see(a, sun, "3 / 0h");
    await c.goto("/portal/5");
    await c.locator(".task").first().waitFor();
    assert.equal(await c.locator(".task").count(), 6);
    assert.doesNotMatch(
      await c.locator("body").innerText(),
      /Omar Hasan|PRIVATE_SPLIT|Review load|capacity only|20 Dec/,
    );
    await a.setViewportSize({width:360,height:844})
    await a.locator("button.person").click();
    await a.locator("dialog .wide").nth(1).click();
    await a.waitForURL("**/projects");
    await press(a, "Menu");
    await press(a, "Calendar");
    await press(a, "Workload");
    await press(a, "Next week");
    await a.locator(sun).tap();
    assert.equal(await btn(a, "Edit availability").count(), 0);
    assert.equal(await btn(a, "Review load").count(), 0);
  }
  assert.deepEqual(errors, []);
  console.log("Round 12", mode, "passed");
} finally {
  console.log(errors);
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}

