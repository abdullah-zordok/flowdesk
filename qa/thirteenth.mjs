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
      path: resolve("qa", "round13", name + ".png"),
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

  await a.goto("/");
  await press(a, "EN");
  await press(a, "Open task");
  await btn(a, "Start timer").waitFor();
  assert.match(a.url(), /task=5-0/);
  const log = async (dt, mins, note) => {
    await a.getByLabel("Entry date").fill("2026-12-" + dt);
    await a.getByLabel("Minutes", { exact: true }).fill(String(mins));
    await a.getByLabel("Internal note").fill(note);
    await press(a, "Log time");
    await see(a, ".entries", note);
  };
  await log(11, 180, "Friday workshop");
  await press(a, "Weekly time");
  await see(a, '[data-source="5-0"]', "03:00:00");
  if (mode === "before") {
    await capture(a, "before", 1440);
    console.log(await a.locator(".timePage").innerText());
  } else {
    await a.setViewportSize({ width: 360, height: 844 });
    const dayButton = (i) =>
      a.locator('[data-day="2026-12-' + String(i).padStart(2, "0") + '"]');
    const row = a.locator('[data-source="5-0"]');
    const member = a.locator(".weeklyTotals select");
    const chosen = async (i) => {
      await dayButton(i).waitFor();
      assert.equal(await dayButton(i).getAttribute("aria-pressed"), "true");
    };
    await btn(a, "By day").tap();
    await chosen(10);
    assert.equal(await a.locator("[data-day]").count(), 7);
    await see(a, ".timeRows", "Planned · no log");
    await see(a, ".timeRows", "Unestimated");
    if (mode === "edge") await capture(a, "edge", 360);
    await a.locator(".timeSwitch .link").tap();
    await chosen(11);
    await see(a, ".dayFlag", "Unplanned");
    await member.selectOption("1");
    await see(a, ".timeRows", "No tasks or entries");
    await member.selectOption("0");
    await row.tap();
    await see(a, ".entries", "Friday workshop");
    await press(a, "Start timer");
    await btn(a, "Pause").waitFor();
    await a.waitForTimeout(1300);
    await press(a, "Pause");
    await btn(a, "Resume").waitFor();
    await press(a, "Weekly time");
    await chosen(11);
    assert.equal(await member.inputValue(), "0");
    await see(a, ".weeklyTotals", "03:00:00");
    await press(a, "عربي");
    await see(a, ".dayFlag", "خارج الخطة");
    await row.tap();
    await see(a, ".entries", "Friday workshop");
    await a.goBack();
    await chosen(11);
    await a.reload();
    await chosen(11);
    assert.equal(await member.inputValue(), "0");
    await press(a, "EN");
    await dayButton(10).focus();
    await a.keyboard.press("Enter");
    await row.tap();
    await see(a, ".entries", "No entries for this day");
    assert.equal(await a.getByLabel("Entry date").inputValue(), "2026-12-10");
    await press(a, "All weeks");
    await see(a, ".entries", "Friday workshop");
    await press(a, "Selected day");
    await log(10, 75, "Kickoff session");
    await see(a, ".entries", "01:15:00");
    await press(a, "Weekly time");
    await chosen(10);
    await see(a, ".weeklyTotals", "04:15:00");
    await see(a, ".dayFlag", "Below estimate");
    await member.selectOption("-1");
    await press(a, "Previous week");
    await see(a, ".timeRows", "No tasks or entries");
    await press(a, "Next week");
    await chosen(10);
    await dayButton(10).tap();
    if (mode === "final") {
      await capture(a, "edge-fixed", 360);
      await row.tap();
      await press(a, "All weeks");
      for (const [dt, mins, note] of [
        ["06", 30, "Project brief"],
        ["08", 65, "Team interviews"],
        ["09", 45, "Design review"],
      ]) {
        await log(dt, mins, note);
      }
      await press(a, "Weekly time");
      await chosen(10);
      await see(a, ".weeklyTotals", "06:35:00");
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
              .locator(".daysGrid")
              .evaluate(
                (el) =>
                  new Set(
                    Array.from(el.querySelectorAll(".dayName b"), (b) =>
                      Math.round(b.getBoundingClientRect().top),
                    ),
                  ).size === 1 &&
                  el.scrollWidth <= el.clientWidth + 1 &&
                  Array.from(el.children).every(
                    (b) => b.scrollWidth <= b.clientWidth + 1,
                  ),
              ),
          );
        }
      };
      await shots("");
      await press(a, "عربي");
      await shots("ar-");
      await press(a, "EN");
      await dayButton(11).tap();
      await row.tap();
      assert.equal(await a.locator(".entries article").count(), 1);
      await press(a, "Edit");
      await a.getByLabel("Entry date").fill("2026-12-10");
      await press(a, "Save changes");
      await see(a, ".entries", "No entries for this day");
      await press(a, "Weekly time");
      await chosen(11);
      await see(a, ".timeRows", "No tasks or entries");
      await dayButton(10).tap();
      await see(a, ".dayFlag", "Over estimate");
      await see(a, ".dayHeading", "04:15:00");
      await see(a, ".weeklyTotals", "06:35:00");
      await capture(a, "after", 1440);
    }
    await c.goto("/portal/5");
    await c.locator(".task").first().waitFor();
    assert.doesNotMatch(
      await c.locator("body").innerText(),
      /Friday workshop|Kickoff session|Next difference|Weekly time/,
    );
    assert.equal(
      await c.locator(".entries,.timePage,.weekBreakdown").count(),
      0,
    );
    await a.setViewportSize({ width: 360, height: 844 });
    await a.locator("button.person").click();
    await a.locator("dialog .wide").nth(1).click();
    await a.waitForURL("**/projects");
    await press(a, "Menu");
    await press(a, "Calendar");
    await press(a, "Workload");
    await press(a, "Weekly time");
    assert.ok(await member.isDisabled());
    assert.equal(await member.inputValue(), "1");
    await press(a, "By day");
    await dayButton(11).tap();
    assert.equal(await row.count(), 0);
    await a.reload();
    assert.ok(
      await member.isDisabled(),
      "Contributor remains restricted on reload",
    );
    await a.goto("/time?week=2026-12-10&day=2026-12-10&member=0");
    await member.waitFor();
    assert.equal(await member.inputValue(), "1");
    assert.equal(await row.count(), 0);
    await a.goto("/time?task=5-0&member=0");
    await a.locator("main .empty").waitFor();
    assert.equal(await a.locator(".entries,.timeForm").count(), 0);
    assert.equal(await row.count(), 0);
  }
  assert.deepEqual(errors, []);
  console.log("Round 13", mode, "passed");
} finally {
  console.log(errors);
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
