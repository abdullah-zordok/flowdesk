import { day } from "../domain.ts";
import { readFile } from "node:fs/promises";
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
  const p = await ctx.newPage();
  const button = (name, page = p) =>
    page.getByRole("button", { name, exact: true });
  const click = (name) => button(name).first().click();
  const fit = async (name) => {
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(400);
    const diff = await p.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    assert.ok(diff <= 1, name + " overflow " + diff);
    await p.mouse.move(1, 1);
    await p.screenshot({
      path: resolve("qa", "round3", name + ".png"),
      fullPage: true,
      animations: "disabled",
    });
  };
  const size = (width) =>
    p.setViewportSize({ width, height: width === 1440 ? 900 : 844 });

  const wait = (selector, text, page = p) =>
    page.locator(selector).filter({ hasText: text }).first().waitFor();
  await p.goto("/catalog");
  await p.locator(".kit").waitFor();
  await fit("desktop");
  await size(768);
  await fit("tablet");
  await size(390);
  await fit("mobile");
  await size(360);
  await fit("compact");
  await click("EN");
  await fit("compact-en");
  await click("عربي");
  await size(1440);
  await p.locator(".library .tabs button").last().click();
  await p.locator(".library .wide").nth(3).click();
  await fit("service");
  await p.locator(".library .tabs button").first().click();
  await click("إنشاء عرض من الاختيار");
  await click("فتح المحرر");
  await wait(".proof", "6,000");
  await fit("feature");
  await size(390);
  await click("معاينة حية");
  await wait(".proof", "6,000");
  await fit("feature-mobile");
  await click("متابعة التحرير");
  await size(1440);
  await click("إرسال للبوابة");
  await button("فتح بوابة العميل").waitFor();
  const client = await ctx.newPage();
  await client.goto("/portal/1");
  await button("اعتماد العرض", client).click();
  await client.locator(".phaseStrip").waitFor();
  await p.goto("/projects/1");
  await p.locator(".workTable").waitFor();
  assert.equal(await p.locator(".workTable .task").count(), 6);
  assert.equal(await client.locator(".phaseLinks button").count(), 3);
  await p.getByLabel("رسالة", { exact: true }).fill("TEAM_ONLY");
  await click("إضافة تعليق");
  await wait("p", "TEAM_ONLY");
  for (let k = 1; k <= 6; k++) {
    await click("إنهاء");
    await p.waitForFunction(
      (n) => document.querySelectorAll(".workTable .s2").length === n,
      k,
    );
  }
  await click("إدارة التسليم");
  await button("مراجعة التسليم", client).click();
  for (const [i, summary] of [
    "خريطة تدفق المستخدم",
    "تصميم متجاوب لثلاث صفحات",
    "ملفات الموقع ودليل التشغيل · مثال تجريبي",
  ].entries()) {
    if (i) {
      await click("المرحلة التالية");
      await button("المرحلة التالية", client).click();
    }
    await p.getByLabel("محتوى التسليم للعميل").fill(summary);
    await click("إتاحة للمراجعة");
    await button("اعتماد النسخة", client).click();
    await button("تأكيد الاعتماد", client).click();
    await wait(".responseBlock", "معتمدة");
  }
  await wait("main", "تم الاستلام");
  await click("مهام المشروع");
  await button("ملخص المشروع", client).click();
  await client.locator(".balance").waitFor();
  await p
    .locator("main")
    .getByRole("button", { name: "المستحقات", exact: true })
    .click();
  await p.locator(".ledgerPanel").waitFor();
  const second = await ctx.newPage();
  await second.goto("/billing/1");
  const prepare = async (page, value, ref) => {
    await button("تسجيل دفعة", page).click();
    await page.getByLabel("المبلغ بالريال").fill(value);
    await page.getByLabel("مرجع تجريبي فريد").fill(ref);
  };
  await prepare(p, "6001", "TEST-01");
  assert.ok(await button("تأكيد التسجيل").isDisabled());
  await p.getByLabel("المبلغ بالريال").fill("2200.50");
  await prepare(second, "2200.50", "TEST-01");
  await Promise.all(
    [p, second].map((tab) =>
      button("تأكيد التسجيل", tab).evaluate((e) => e.click()),
    ),
  );
  for (const tab of [p, second]) {
    await tab.locator(".entry").first().waitFor();
    if (await tab.locator("dialog").count()) await tab.keyboard.press("Escape");
    assert.equal(await tab.locator(".entry").count(), 1);
  }
  await wait(".balance", "3,799.50", client);
  await second.close();
  await fit("billing");
  await click("الإيصال");
  await p.locator("article").waitFor();
  await p.emulateMedia({ media: "print" });
  await fit("receipt");
  await p.pdf({ path: resolve("qa/round3/receipt.pdf"), format: "A4" });
  await p.emulateMedia({ media: "screen" });
  await p.goto("/billing/1");
  await prepare(p, "1", "test-01");
  assert.ok(await button("تأكيد التسجيل").isDisabled());
  await p.keyboard.press("Escape");
  await click("عكس القيد");
  await p.getByLabel("سبب العكس الداخلي").fill("REVERSE_INTERNAL");
  await click("تأكيد التسجيل");
  await wait(".entry", "REVERSE_INTERNAL");
  await client.waitForFunction(() =>
    document.querySelector(".sums div:last-child").innerText.includes("6,000"),
  );
  await prepare(p, "2500", "TEST-02");
  await click("تأكيد التسجيل");
  await wait(".balance", "3,500", client);
  await p.reload();
  await wait(".entry", "REVERSE_INTERNAL");
  await fit("ledger-history");
  await client.reload();
  await wait(".balance", "3,500", client);
  assert.ok(
    !/TEST-0|TEAM_ONLY|REVERSE_INTERNAL|سارة علي|عمر حسن|لينا سعد/.test(
      await client.innerText("body"),
    ),
  );
  await client.screenshot({
    path: resolve("qa/round3/result.png"),
    fullPage: true,
    animations: "disabled",
  });
  await client.setViewportSize({ width: 390, height: 844 });
  await client.screenshot({
    path: resolve("qa/round3/client-390.png"),
    fullPage: true,
    animations: "disabled",
  });
  await size(768);
  await fit("billing-768");
  await size(360);
  await fit("billing-360");
  await size(1440);
  await click("متأخر");
  await wait(".ledgerPanel", "صفحة إطلاق المنتج");
  await fit("overdue");
  await p.goto("/today");
  await p.locator(".recent .wide").first().click();
  await wait(".ledgerPanel", "صفحة إطلاق المنتج");
  await p.goto("/catalog");
  await p.locator(".library .wide").nth(1).click();
  await fit("arabic");
  await click("EN");
  await fit("catalog-en");
  await p.goto("/quotes/2");
  await click("Choose from catalog");
  await p.locator("dialog .wide").nth(2).click();
  await wait(".proof", "7,200");
  await click("Choose from catalog");
  await p.locator("dialog").getByText("Services", { exact: true }).click();
  await p.locator("dialog .wide").first().click();
  await wait(".proof", "8,400");
  assert.deepEqual(errors, []);
  console.log("Round 3 passed");
} catch (e) {
  console.log(errors);
  throw e;
} finally {
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
