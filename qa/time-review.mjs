import { resolve, extname } from "node:path";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
const root = process.env.FLOW_EVIDENCE;
import { chromium } from "playwright";
const bin = resolve(
  process.env.LOCALAPPDATA || ".",
  "ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-win64/chrome-headless-shell.exe",
);
const b = await chromium.launch(existsSync(bin) ? { executablePath: bin } : {});
const baseURL = "https://flowdesk.invalid",
  errors = [];
const mime = {
  ".js": "application/javascript",
  ".html": "text/html",
  ".woff2": "font/woff2",
  ".css": "text/css",
  ".svg": "image/svg+xml",
};
async function setup(dist, width, lang) {
  const ctx = await b.newContext({
    baseURL,
    viewport: { width, height: width <= 390 ? 844 : 960 },
    hasTouch: width < 768,
    reducedMotion: "reduce",
  });
  const files = new Set();
  await ctx.route("**/*", async (r) => {
    const u = new URL(r.request().url());
    if (u.origin !== baseURL || u.pathname.startsWith("/api")) {
      errors.push(u.pathname);
      return r.abort();
    }
    const f = resolve(
      dist,
      r.request().resourceType() === "document"
        ? "index.html"
        : u.pathname.slice(1),
    );
    if (!existsSync(f)) {
      errors.push(f);
      return r.abort();
    }
    files.add(f);
    return r.fulfill({ path: f, contentType: mime[extname(f)] });
  });
  await ctx.addInitScript((l) => {
    if (location.protocol !== "https:") return;
    if (!localStorage.getItem("fd-l")) localStorage.setItem("fd-l", l);
    Date.now = () =>
      Date.parse("2026-12-15T12:00Z") +
      Number(sessionStorage.getItem("elapsed") || 0);
  }, lang);
  ctx.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
  ctx.setDefaultTimeout(6000);
  return { ctx, p: await ctx.newPage(), files };
}

try {
  const { ctx, p, files } = await setup("dist", 390, "en");
  const review = p.getByTestId("week-review");
  const expectState = async (value) =>
    p.locator('[data-review-state="' + value + '"]').waitFor();
  const logged = p.getByTestId("logged");
  const approve = p.getByTestId("approve-week");
  const btn = (name) => p.getByRole("button", { name, exact: true }).first();
  const task = p.locator('[data-week-task="0-0"]');
  const back = p.locator("main .back").first();
  const confirm = p.locator("main dialog .primary");
  const enter = async (minutes) => {
    await p
      .locator('.timeForm input[type="number"]')
      .first()
      .fill(String(minutes));
    await p.locator(".timeForm input:not([type])").fill("TIME-PRIVATE-MARKER");
    await p.locator(".timeForm .primary").tap();
    await p
      .locator(".timeGrid article strong")
      .filter({ hasText: minutes === 145 ? "02:25:00" : "03:30:00" })
      .first()
      .waitFor();
  };
  const matrix = async (name) => {
    for (const lang of ["en", "ar"]) {
      for (const width of [360, 390, 768, 1440]) {
        await p.setViewportSize({ width, height: width < 768 ? 844 : 960 });
        await p.evaluate(() => document.fonts.ready);
        await p.waitForTimeout(100);
        assert.equal(
          await p.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          ),
          0,
          name + width + lang,
        );
        if (root)
          await p.screenshot({
            path: resolve(root, name + "-" + lang + "-" + width + ".png"),
            fullPage: true,
            animations: "disabled",
          });
      }
      await btn(lang === "en" ? "عربي" : "EN").click();
    }
  };
  await p.goto("/time?week=2026-12-15&member=0");
  await p.getByTestId("open-time-review").waitFor();
  assert.ok(![...files].some((x) => /timeReview-|planning-/.test(x)));
  await p.getByTestId("open-time-review").tap();
  await expectState("open");
  assert.equal(await approve.isDisabled(), true);
  await task.tap();
  await enter(145);
  await back.tap();
  await expectState("open");
  assert.equal(await logged.innerText(), "02:25:00");
  await p.goBack();
  await p.locator(".timeForm").waitFor();
  await btn("Start timer").tap();
  await btn("Pause").waitFor();
  await p.evaluate(() => sessionStorage.setItem("elapsed", "540000"));
  await back.tap();
  await p.getByTestId("pending-timer").getByText("00:09:00").waitFor();
  assert.equal(await logged.innerText(), "02:25:00");
  await approve.tap();
  await p.keyboard.press("Escape");
  await expectState("open");
  await approve.tap();
  await p.evaluate(() => {
    const old = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k.startsWith("flowdesk.week.")) {
        Storage.prototype.setItem = old;
        throw Error("isolated storage error");
      }
      old.call(this, k, v);
    };
  });
  await confirm.tap();
  await review.getByRole("alert").waitFor();
  await approve.tap();
  await confirm.press("Enter");
  await expectState("approved");
  await p.reload();
  await expectState("approved");
  assert.doesNotMatch(
    await p.evaluate(() => JSON.stringify(localStorage)),
    /TIME-PRIVATE-MARKER/,
  );
  await matrix("approved");
  await task.press("Enter");
  await btn("Edit").click();
  await enter(210);
  await back.click();
  await expectState("changed");
  assert.equal(await logged.innerText(), "03:30:00");
  await matrix("changed");
  const peer = await ctx.newPage();
  await peer.goto(p.url());
  await peer.getByTestId("approve-week").click();
  await btn("Reopen").click();
  await confirm.click();
  await expectState("reopened");
  await peer.locator("main dialog .primary").click();
  await peer.locator("main [role=alert]").waitFor();
  await peer.close();
  await approve.click();
  await confirm.click();
  await expectState("approved");
  await btn("Next week").click();
  await review.waitFor();
  assert.equal(await logged.innerText(), "00:00:00");
  await btn("Previous week").click();
  await expectState("approved");
  await p.locator(".wrRoster button").nth(1).click();
  await review.waitFor();
  assert.equal(await logged.innerText(), "00:00:00");
  await p.goBack();
  await expectState("approved");
  await p.locator(".wrRange").press("Enter");
  await p.locator("dialog input[type=date]").fill("2035-08-01");
  await confirm.click();
  await expectState("empty");
  if (root) await p.screenshot({ path: resolve(root, "empty.png") });
  await p.goto("/time-review?week=2026-02-31&member=0");
  await expectState("approved");
  // Hold the simulated outage through modulepreload and the actual import.
  const chunk = "**/assets/timeReview-*.js";
  await p.route(chunk, (r) => r.abort());
  await p.goto("/time-review");
  await p.locator("main [role=alert]").waitFor();
  await p.unroute(chunk);
  await btn("Retry").click();
  await expectState("approved");
  assert.equal(await logged.innerText(), "03:30:00");
  // Invalid device storage must never be silently overwritten.
  await p.evaluate(() =>
    localStorage.setItem("flowdesk.week.v1.2026-12-13.0", "{"),
  );
  await p.reload();
  await expectState("unavailable");
  assert.equal(await approve.count(), 0);
  await review.getByRole("alert").waitFor();
  await p.evaluate(() => sessionStorage.setItem("fd-role", "1"));
  await p.goto("/time-review?week=2026-12-15&member=0");
  await review.waitFor();
  assert.equal(await approve.count(), 0);
  assert.equal(await logged.innerText(), "00:00:00");
  assert.equal(await p.locator(".wrRoster button").count(), 1);
  await p.goto("/portal/6");
  await p.locator(".balance").waitFor();
  assert.doesNotMatch(
    await p.locator("body").ariaSnapshot(),
    /TIME-PRIVATE-MARKER|Reopen|Review hours|Last approval/,
  );
  await ctx.close();
  assert.deepEqual(errors, []);
  console.log(
    "PASS review, approval failure/retry, undo, changes, stale tab, navigation, filters, permissions, portal, EN/AR matrix",
  );
} finally {
  await b.close();
}
