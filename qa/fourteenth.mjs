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
      path: resolve("qa", "round14", name + ".png"),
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
  await press(a, "إنشاء عرض سعر");
  await press(a, "EN");
  await press(a, "Send to portal");
  await press(a, "Open client portal");
  if (mode !== "before") {
    await b.goto("/portal/1");
    await btn(b, "Approve quote").waitFor();
    await press(b, "Request changes");
    await b.getByLabel("Comment").fill("STALE_REVIEW");
  }
  await press(a, "Request changes");
  await a
    .getByLabel("Comment")
    .fill("Please add a usability review and adjust quantities.");
  await press(a, "Confirm request");
  await see(a, "main p", "Please add");
  await press(a, "Return as manager");
  await press(a, "New version");
  const fill = (name, value) => a.getByLabel(name, { exact: true }).fill(value);
  const line = (n, k) => a.locator(".item").nth(n).locator("input").nth(k);
  await line(0, 1).fill("1.25");
  await line(0, 2).fill("249.99");
  await line(1, 0).fill("Usability review");
  await line(1, 2).fill("285.05");
  await fill("Discount %", "7");
  await fill("Valid until", "2027-01-10");
  await fill("Client notes", "Includes one review session.");
  await a
    .locator(".splitQuote textarea")
    .last()
    .fill("Final files within five working days.");
  await press(a, "Save & preview");
  await btn(a, "Send to portal").waitFor();
  if (mode !== "before") {
    await a.setViewportSize({ width: 360, height: 844 });
    await c.goto("/portal/1");
    await c.locator("main .empty").waitFor();
    assert.equal(await c.locator(".quoteChanges,.sheet").count(), 0);
    await a.locator(".diffSwitch").tap();
    await see(a, ".diffRow", "Usability review");
    await press(a, "Edit");
    await line(1, 0).fill("UNSAVED_LINE");
    await a.getByLabel("Versions").selectOption("2");
    await see(a, ".sheet", "Usability review");
  }
  await press(a, "Send to portal");
  await press(a, "Open client portal");
  await see(a, ".sheet", "Usability review");
  if (mode === "before") {
    await capture(a, "before", 1440);
    console.log(await a.locator("main").innerText());
  } else {
    const compare = a.locator(".diffSwitch");
    await btn(b, "Review current version").waitFor();
    assert.equal(await btn(b, "Approve quote").count(), 0);
    assert.equal(await b.locator("dialog[open]").count(), 0);
    await press(b, "Review current version");
    await btn(b, "Approve quote").waitFor();
    assert.doesNotMatch(
      await a.locator("body").innerText(),
      /UNSAVED_LINE|STALE_REVIEW/,
    );
    const paper = await a.locator(".sheet").innerText();
    await compare.tap();

    await see(a, ".diffTotals", "1,571");
    await see(a, ".diffRow", "Design handoff");
    await see(a, ".diffRow", "2027");
    await see(a, ".diffRow", "Final files");
    await see(a, ".diffRow", "Includes one review");
    await a.locator(".diffMath summary").tap();
    await see(a, ".diffMath", "0.22");
    if (mode === "edge") await capture(a, "edge", 360);
    const clearRows = () =>
      a.evaluate(
        () =>
          document.querySelector(".actions.sticky").getBoundingClientRect()
            .top >=
          document.querySelector(".quoteChanges").getBoundingClientRect()
            .bottom,
      );
    assert.ok(await clearRows(), "Decision bar overlaps comparison");
    await a.locator(".diffFilter input").tap();
    assert.equal(await a.locator(".diffRow").count(), 3);
    await press(a, "عربي");
    await see(a, ".diffRow", "الخصم");
    await press(a, "EN");
    await a.locator(".diffFilter input").tap();
    assert.equal(await a.locator(".sheet").innerText(), paper);
    await btn(a, "Go to quote").tap();
    assert.ok(
      await a.locator(".sheet").evaluate((el) => el === document.activeElement),
    );
    if (mode === "final") await capture(a, "edge-fixed", 360);
    await a.emulateMedia({ media: "print" });
    assert.ok(await compare.isHidden());
    assert.ok(await a.locator(".sheet").isVisible());
    assert.equal(await a.locator(".sheet").innerText(), paper);
    await a.pdf({ format: "A4", path: resolve("qa", "round14", "quote.pdf") });
    await a.emulateMedia({ media: "screen" });
    await a.goBack();
    await a.getByLabel("Versions").selectOption("1");
    await see(a, ".notice", "Superseded");
    assert.equal(await a.locator(".diffSwitch").count(), 0);
    assert.equal(await btn(a, "Approve quote").count(), 0);
    await a.getByLabel("Versions").selectOption("2");
    await compare.focus();
    await a.keyboard.press("Enter");
    await see(a, ".diffTotals", "1,571");
    if (mode === "final") await capture(a, "manager", 1440);
    await a.reload();
    await compare.tap();
    await see(a, ".diffRow", "Usability review");
    await press(a, "Open client portal");
    await compare.tap();
    await see(a, ".diffTotals", "1,571");
    if (mode === "final") {
      const shots = async (prefix) => {
        for (const [w, n] of [
          [1440, "desktop"],
          [768, "tablet"],
          [390, "mobile"],
          [360, "360"],
        ]) {
          await capture(a, prefix + n, w);
          assert.ok(await clearRows());
          assert.ok(
            await a
              .locator(".quoteChanges")
              .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
          );
        }
      };
      await shots("");
      await press(a, "عربي");
      await shots("ar-");
      for (const selector of [".sheet p bdi", ".diffRow bdi"]) {
        const text = a
          .locator(selector)
          .filter({ hasText: "Includes one review session." });
        assert.equal(
          await text.evaluate((el) => getComputedStyle(el).direction),
          "ltr",
        );
      }
      await a.emulateMedia({ media: "print" });
      assert.ok(await compare.isHidden());
      assert.equal(await a.locator(".sheet").count(), 1);
      await a.pdf({
        format: "A4",
        path: resolve("qa", "round14", "quote-ar.pdf"),
      });
      await a.emulateMedia({ media: "screen" });
      await press(a, "EN");
      await a.setViewportSize({ width: 1440, height: 900 });
      await a.locator(".diffMath summary").click();
      await capture(a, "calculation", 1440);
    }
    await Promise.all(
      [a, b].map((page) =>
        btn(page, "Approve quote").evaluate((el) => el.click()),
      ),
    );
    await see(a, "main", "Quote approved");
    await see(b, "main", "Quote approved");
    await a.reload();
    await see(a, "main", "Quote approved");
    assert.equal(await a.locator(".task").count(), 4);
    assert.equal(await btn(a, "Approve quote").count(), 0);
    if (mode === "final") await capture(a, "after", 1440);
    await press(a, "Return as manager");
    await a.locator(".workTable").waitFor();
    assert.equal(await a.locator(".workTable .task").count(), 4);
    await a.setViewportSize({ width: 1440, height: 900 });
    await press(a, "Projects");
    assert.equal(
      await a
        .locator(".record")
        .filter({ hasText: "Service platform" })
        .count(),
      1,
    );
  }
  assert.deepEqual(errors, []);
  console.log("Round 14", mode, "passed");
} finally {
  console.log(errors);
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
