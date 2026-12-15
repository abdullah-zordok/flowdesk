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
      path: resolve("qa", "round11", name + ".png"),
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
  assert.equal(await a.locator(".linkedCell").count(), 2);
  await see(a, '[data-cell="1-0"]', "3 / 3h");
  await see(a, '[data-cell="1-1"]', "5 / 5h");
  const openDay = async () => {
    await a.locator('[data-cell="1-0"]').tap();
    await see(a, ".partTrail", "One task");
  };
  await openDay();
  if (mode === "before") {
    await capture(a, "before", 1440);
    console.log(await a.locator("dialog").innerText());
  } else {
    const edit = async () => btn(a, "Move hours").tap();
    const close = async () => {
      await a.keyboard.press("Escape");
      await a.locator("dialog").waitFor({ state: "hidden" });
    };
    const confirm = btn(a, "Confirm move");
    const amount = (h) => fill("Hours to move", String(h));
    const dest = (d) => fill("Destination", "2026-12-" + d);
    await a.setViewportSize({ width: 360, height: 812 });
    await edit();
    await see(a, ".shiftWarning", "Not enough capacity");
    if (mode === "edge") await capture(a, "edge", 360);
    if (mode === "final") {
      const [bad, good] = await a
        .locator(".impact b.red,.impact b[dir]")
        .evaluateAll((els) =>
          els.reverse().map((el) => getComputedStyle(el).color),
        );
      assert.notEqual(bad, good);
      await capture(a, "edge-fixed", 360);
    }
    for (const h of [0, 3.25, 0.1]) {
      await amount(h);
      await see(a, ".shiftWarning", "quarter");
      assert.ok(await confirm.isDisabled());
    }
    await amount(1.25);
    for (const [d, r] of [
      [18, "dependency"],
      [19, "No availability"],
      [20, "different"],
      [22, "due date"],
    ]) {
      await dest(d);
      await see(a, ".shiftWarning", r);
      assert.ok(await confirm.isDisabled());
    }
    await press(a, "Cancel");
    await close();
    await press(a, "عربي");
    await a.locator('[data-cell="1-0"]').tap();
    await btn(a, "نقل ساعات").tap();
    await see(a, ".shiftWarning", "لا تكفي");
    await close();
    await press(a, "EN");
    await a.goBack();
    await a.locator(".scopeVerdict").waitFor();
    await a.goForward();
    await a.reload();
    await see(a, '[data-cell="1-0"]', "3 / 3h");
    await b.goto("/workload?date=2026-12-19");
    await capacity(b, 6, 3);
    await openDay();
    await edit();
    await amount(1.25);
    await see(a, ".portionBalance", "1.75h");
    await capacity(b, 6, 1);
    await see(a, ".shiftWarning", "Plan changed");
    assert.ok(await confirm.isDisabled());
    await close();
    await capacity(b, 6, 3);
    await openDay();
    await edit();
    await amount(1.25);
    await see(a, ".portionBalance", "1.75h");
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
                (d) =>
                  d.scrollWidth <= d.clientWidth + 1 &&
                  d.querySelector(".primary").getBoundingClientRect().bottom <=
                    innerHeight,
              ),
          );
        }
      };
      await dest(21);
      await see(a, ".shiftWarning", "Use 19 Dec");
      await press(a, "Use 19 Dec");
      await shots("");
      await close();
      await press(a, "عربي");
      await a.locator('[data-cell="1-0"]').tap();
      await btn(a, "نقل ساعات").tap();
      await fill("الساعات", "1.25");
      await shots("ar-");
      await close();
      await press(a, "EN");
      await openDay();
      await edit();
      await amount(1.25);
    }
    await confirm.tap();
    await see(a, '[data-cell="1-6"]', "1.25 / 3h");
    if (mode === "final") assert.match(a.url(), /date=2026-12-19/);
    await press(a, "Undo");
    await see(a, '[data-cell="1-0"]', "3 / 3h");
    await b.goto("/workload?date=2026-12-20");
    await capacity(b, 1, 8);
    await openDay();
    await edit();
    await dest(21);
    await see(a, ".mergeNotice", "8h");
    await confirm.focus();
    await a.keyboard.press("Enter");
    await see(a, '[data-cell="1-1"]', "8 / 8h");
    await a.reload();
    await see(a, '[data-cell="1-1"]', "8 / 8h");
    assert.equal(await a.locator(".linkedCell").count(), 1);
    await a.locator('[data-cell="1-1"]').tap();
    await see(a, ".partTrail", "Merged");
    if (mode === "final") await capture(a, "after", 390);
    await close();
    await c.goto("/portal/5");
    await c.locator(".task").first().waitFor();
    assert.equal(await c.locator(".task").count(), 5);
    assert.doesNotMatch(
      await c.locator("body").innerText(),
      /PRIVATE_SPLIT|Omar Hasan|20 Dec|Move hours/,
    );
    await b.goto("/time?week=2026-12-20");
    await see(b, '[data-source="5-4"]', "08:00:00");
    assert.equal(await b.locator('[data-source="5-4"]').count(), 1);
  }
  assert.deepEqual(errors, []);
  console.log("Round 11", mode, "passed");
} finally {
  console.log(errors);
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
