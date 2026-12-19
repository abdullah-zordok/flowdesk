import assert from "node:assert/strict";
import { chromium } from "playwright";
import { resolve, extname } from "node:path";
import { existsSync } from "node:fs";

const baseURL = "https://flowdesk.invalid";
const mime = {
  ".js": "application/javascript",
  ".css": "text/css",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".html": "text/html",
};
const executablePath = resolve(
  process.env.LOCALAPPDATA || ".",
  "ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-win64/chrome-headless-shell.exe",
);
const browser = await chromium.launch(
  existsSync(executablePath) ? { executablePath } : {},
);
try {
  for (const width of [390, 1440]) {
    const page = await browser.newPage({
      baseURL,
      viewport: { width, height: 844 },
      hasTouch: width < 768,
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(6500);
    const errors = [],
      requests = [],
      scripts = [];
    page.on("pageerror", (e) => errors.push(e.message));
    let blockReports = true;
    // Intercept the complete origin. No HTTP server or guest credentials are needed.
    await page.route("**/*", async (route) => {
      const req = route.request(),
        url = new URL(req.url());
      if (url.origin !== baseURL) {
        errors.push(url.origin);
        return route.abort();
      }
      if (url.pathname.startsWith("/api/")) {
        requests.push([req.method(), req.headers()["x-metadata"]]);
        return route.fulfill({ status: 503, json: {} });
      }
      const path =
        req.resourceType() === "document"
          ? "index.html"
          : url.pathname.slice(1);
      if (path.endsWith(".js")) scripts.push(path);
      if (blockReports && path.startsWith("assets/reports-"))
        return route.abort();
      return route.fulfill({
        path: resolve("dist", path),
        contentType: mime[extname(path)],
      });
    });
    await page.addInitScript(() => {
      if (location.protocol === "https:") localStorage.setItem("fd-l", "en");
    });
    const act = (el) => (width < 768 ? el.tap() : el.press("Enter"));
    const button = (name) =>
      page.getByRole("button", { name, exact: true }).first();
    const goto = async (path) => {
      await page.goto(path);
      await page
        .locator("main h1:visible, main .detail h2:visible")
        .first()
        .waitFor();
    };
    await goto("/");
    await page.locator(".nextWork").waitFor();
    assert.equal(scripts.length, 1);
    assert.equal(requests.length, 0);
    await act(page.locator("#labs-cloud #launch"));
    await page
      .locator("#labs-cloud dialog")
      .getByText(/Cloud offline/)
      .waitFor();
    assert.deepEqual(requests, [["GET", "1"]]);
    await page.keyboard.press("Escape");

    await goto("/deliveries");
    assert.equal(new Set(scripts).size, 1);
    await act(page.locator("#delivery-6-0"));
    await page.locator(".versionEditor").waitFor();
    await act(page.locator(".reviewNav .back"));
    await page.locator("#delivery-6-0:focus").waitFor();

    await goto("/pipeline/1");
    await act(button("Edit opportunity"));
    const name = page.locator("main dialog input").first();
    await name.fill("Local QA");
    await act(button("Save opportunity"));
    await page.locator("main dialog").waitFor({ state: "hidden" });
    await page.locator(".detail h2").filter({ hasText: "Local QA" }).waitFor();

    await page.goto("/reports");
    await page.locator("main [role=alert]").waitFor();
    blockReports = false;
    await act(button("Retry"));
    const row = page.locator('[data-report="deal-1"]');
    await row.filter({ hasText: "Local QA" }).waitFor();
    await act(row);
    await page.locator(".detail h2:focus").waitFor();
    await page.goBack();
    await page.locator('[data-report="deal-1"]:focus').waitFor();

    await goto("/workload");
    const slot = page.locator('[data-cell="1-4"]');
    const prior = await slot.innerText();
    await act(slot);
    await act(button("Edit availability"));
    await page.getByLabel("Available hours").fill("3.5");
    await act(button("Save"));
    await button("Undo").waitFor();
    assert.notEqual(await slot.innerText(), prior);
    await act(button("Undo"));
    await page.locator(".loadUndo").waitFor({ state: "hidden" });
    assert.equal(await slot.innerText(), prior);

    for (const path of [
      "/projects/5?scope=latest",
      "/billing",
      "/calendar",
      "/time",
      "/clients",
      "/team",
      "/catalog",
      "/quotes/1",
      "/portal/6",
    ]) {
      await goto(path);
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        path,
      );
    }
    assert.equal(await page.locator("#labs-cloud").count(), 0);
    assert.equal(requests.length, 1);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(
      width,
      "PASS cold routes, offline metadata, edit, retry, report focus and undo",
    );
  }
} finally {
  await browser.close();
}
