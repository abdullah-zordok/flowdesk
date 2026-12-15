import { agingFixture } from "./aging-fixture.mjs";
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
      path: resolve("qa", "round15", name + ".png"),
      fullPage: !(await page.locator("dialog[open]").count()),
      animations: "disabled",
    });
  };

  await ctx.addInitScript(
    (shift) => {
      const original = Date.now.bind(Date);
      Date.now = () => original() + shift;
    },
    Date.parse("2026-12-13T09:00:00Z") - Date.now(),
  );

  const a = team,
    c = client,
    b = peer,
    url = "/projects/5?scope=latest",
    pub = "/portal/5?scope=latest";

  const mode = process.argv[2] ?? "final";

  await a.goto("/");

  await press(a, "EN");
  await press(a, "Receivables");
  await press(a, "Overdue");
  await see(a, ".ledgerPanel", "Product launch page");
  if (mode === "before") {
    await capture(a, "before", 1440);
    console.log(await a.locator("main").innerText());
  } else {
    await press(a, "Receivables aging");
    const band = (k) => a.locator('[data-band="' + k + '"]');
    const clientCard = (i) => a.locator('[data-client-age="' + i + '"]');
    const contract = (i) => a.locator('[data-aged-contract="' + i + '"]');
    const selected = async (n) => {
      await a.locator('[data-selected-amount="' + n + '"]').waitFor();
    };
    await selected(36000);
    await band("old").click();
    await see(a, ".ageBlank", "No balances");
    await press(a, "View all balances");
    await selected(36000);
    // Private Playwright profile only, never the user's database.
    await a.evaluate(
      (data) =>
        new Promise((resolve, reject) => {
          const req = indexedDB.open("flowdesk", 1);
          req.onsuccess = () => {
            const db = req.result;
            const tx = db.transaction("workspace", "readwrite");
            tx.objectStore("workspace").put(data, 1);
            tx.oncomplete = () => {
              db.close();
              resolve();
            };
            tx.onabort = () => reject(tx.error);
          };
          req.onerror = () => reject(req.error);
        }),
      agingFixture(),
    );
    await a.reload();
    await a.setViewportSize({ width: 360, height: 844 });
    await band("old").tap();
    await selected(940075);
    assert.deepEqual(
      await a
        .locator(".ageClient")
        .evaluateAll((els) => els.map((x) => x.dataset.clientAge)),
      ["0", "1"],
    );
    await clientCard(0).tap();
    assert.equal(
      await a.locator(".ageContracts button[data-aged-contract]").count(),
      2,
    );
    if (mode === "edge") await capture(a, "edge", 360);
    await press(a, "All balances for this client");
    await contract(5).waitFor();
    await contract(5).tap();
    await press(a, "Back to aging");
    await contract(5).waitFor();
    assert.equal(
      await band("old").getAttribute("aria-pressed"),
      "true",
      "Returning from another contract lost the age band",
    );
    await see(a, ".ageExtra", "6,935.75");
    await press(a, "Selected band only");
    if (mode === "final") {
      await capture(a, "edge-fixed", 360);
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
              .locator(".aging")
              .evaluate((el) =>
                [...el.querySelectorAll("button")].every(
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
      await contract(9).focus();
      await a.keyboard.press("Enter");
      await see(a, ".ledgerPanel", "Client platform design");
      await a.goBack();
      await contract(9).waitFor();
    }
    await contract(9).tap();
    await see(a, ".ledgerPanel", "Client platform design");
    await a.goBack();
    await selected(940075);
    await contract(9).waitFor();
    await press(a, "عربي");
    await contract(9).tap();
    await press(a, "العودة لأعمار المستحقات");
    await a.reload();
    await contract(9).waitFor();
    await press(a, "EN");
    await b.goto("/billing/9");
    const confirm = async () => {
      await press(b, "Confirm entry");
      await b.locator("dialog").waitFor({ state: "hidden" });
    };
    await press(b, "Record payment");
    await b.getByLabel("Amount in SAR").fill("1000.25");
    await b.getByLabel("Unique demo reference").fill("PRIVATE-AGE");
    await confirm();
    await selected(840050);
    await press(b, "Reverse");
    await b.getByLabel("Internal reversal reason").fill("PRIVATE_REVERSAL");
    await confirm();
    await selected(940075);
    await press(b, "Change due date");
    await b.getByLabel("Date", { exact: true }).fill("2026-12-13");
    await confirm();
    await selected(520075);
    assert.equal(await contract(9).count(), 0);
    assert.equal(await band("today").getAttribute("data-amount"), "559500");
    await b.goto("/billing/10");
    await press(b, "Change due date");
    await b.getByLabel("Date", { exact: true }).fill("2026-12-25");
    await confirm();
    await selected(365000);
    await see(a, ".ageNotice", "no balance");
    assert.equal(await clientCard(0).count(), 0);
    await band("today").focus();
    await a.keyboard.press("Enter");
    await selected(559500);
    if (mode === "final") await capture(a, "after", 1440);
    await a.setViewportSize({ width: 360, height: 844 });

    await band("today").tap();
    await clientCard(0).tap();
    await contract(9).tap();
    await press(a, "Receipt");
    await a.locator(".sheet").waitFor();
    await press(a, "Receivables");
    await see(a, ".ledgerPanel", "Client platform design");
    await press(a, "Back to aging");
    await contract(9).waitFor();
    await a.locator(".aging > .back").click();
    await see(a, ".ledgerPanel", "Product launch page");
    assert.equal(await a.locator(".ledgerList .active").innerText(), "Overdue");
    await c.goto("/portal/9");
    await c.locator(".balance").waitFor();
    assert.doesNotMatch(
      await c.locator("body").innerText(),
      /PRIVATE-AGE|PRIVATE_REVERSAL|Receivables aging|Identity system/,
    );
    await a.goto("/today");
    await a.locator(".recent").first().waitFor();
    assert.doesNotMatch(await a.locator("body").innerText(), /Archived sample/);
    await a.locator("button.person").click();
    await a.locator("dialog .wide").nth(1).click();
    await a.waitForURL("**/projects");
    await a.goto("/billing?age=old");
    await a.locator("main .empty").waitFor();
    assert.equal(await a.locator(".aging,.ledgerPanel").count(), 0);
  }
  assert.deepEqual(errors, []);
  console.log("Round 15", mode, "passed");
} finally {
  console.log(errors);
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
