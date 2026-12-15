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
      path: resolve("qa", name + ".png"),
      fullPage: true,
      animations: "disabled",
    });
  };
  const size = (width) =>
    p.setViewportSize({ width, height: width === 1440 ? 900 : 844 });
  await p.goto("/today");
  await p.locator(".record").first().waitFor();
  await fit("today-1440");
  console.log("local metrics", await p.evaluate(() => window.metrics));
  await click("فرصة جديدة");
  await p.keyboard.press("Escape");
  await p.locator("dialog").waitFor({ state: "detached" });
  assert.ok(
    await button("فرصة جديدة").evaluate((el) => el === document.activeElement),
  );
  await click("إنشاء عرض سعر");
  await fit("quote");
  await click("حفظ ومعاينة");
  await p.getByText(/540/).first().waitFor();
  await p.emulateMedia({ media: "print" });
  await fit("print");
  await p.pdf({ path: resolve("qa/quote.pdf"), format: "A4" });
  await p.emulateMedia({ media: "screen" });
  await click("إرسال للبوابة");
  await click("فتح بوابة العميل");
  await fit("portal");
  await p.getByText(/540/).first().waitFor();
  const other = await ctx.newPage();
  await other.goto("/portal/1");
  const approve = "اعتماد العرض";
  await button(approve, other).waitFor();
  await Promise.all(
    [p, other].map((x) => button(approve, x).evaluate((el) => el.click())),
  );
  await p.getByText("تم اعتماد العرض").waitFor();
  await click("العودة كمدير");
  assert.equal(await p.locator(".task").count(), 4);
  await click("إنهاء");
  await p.getByText("25%", { exact: true }).waitFor();
  await click("إنهاء");
  await other.getByText("50%", { exact: true }).waitFor();
  await p.reload();
  await p.getByText("50%", { exact: true }).waitFor();
  await fit("project");
  await click("لوحة");
  const source = p
    .locator(".board .task")
    .filter({ hasText: "تصميم الواجهات" })
    .first();
  await p.bringToFront();
  await fit("board-start");
  const target = p.locator(".board>div").nth(1);
  assert.equal(await source.getAttribute("draggable"), "true");
  await p.evaluate(() => {
    window.drags = [];
    for (const event of ["dragstart", "drop", "dragend"])
      document.addEventListener(event, (e) =>
        window.drags.push([
          event,
          e.target.tagName,
          e.dataTransfer.getData("text/plain"),
        ]),
      );
  });
  await source.dragTo(target, {
    sourcePosition: { x: 6, y: 6 },
    targetPosition: { x: 18, y: 20 },
  });
  const drags = await p.evaluate(() => window.drags);
  console.log("Board events", drags);
  if (!drags.some(([name]) => name === "drop")) {
    console.log("Checking the handler with explicit DOM drag events");
    const dataTransfer = await p.evaluateHandle(() => new DataTransfer());
    await source.dispatchEvent("dragstart", { dataTransfer });
    await target.dispatchEvent("dragover", { dataTransfer });
    await target.dispatchEvent("drop", { dataTransfer });
  }
  await p.locator(".board>div").nth(1).locator(".task").first().waitFor();
  await fit("project-board");
  await click("جدول");
  await p.locator(".workTable .next select").selectOption("0");
  await p.waitForFunction(
    () => document.querySelector(".workTable .next select")?.value === "0",
  );
  await click("كل المشاريع");
  assert.equal(await p.locator(".record").count(), 3);
  await p.goto("/clients");
  await p.locator("textarea").fill("PRIVATE_EXAMPLE");
  await click("حفظ الملاحظة");
  await p.locator("main p").filter({ hasText: "PRIVATE_EXAMPLE" }).waitFor();
  await p.goto("/portal/3");
  await click("طلب تعديل");
  await p.locator("textarea").fill("Revision");
  await click("تأكيد الطلب");
  await p.locator("main p").filter({ hasText: "Revision" }).waitFor();
  assert.equal(await button(approve).count(), 0);
  assert.ok(!(await p.innerText("body")).includes("PRIVATE_EXAMPLE"));
  await click("العودة كمدير");
  await click("إصدار جديد");
  await p.locator(".item input[type=number]").nth(1).fill("300");
  await click("إرسال للبوابة");
  await click("فتح بوابة العميل");
  await p.getByText(/630/).first().waitFor();
  await p.getByText(/V2/).waitFor();
  await p.goto("/projects/6");
  await click("إدارة التسليم");
  await p.getByLabel("محتوى التسليم للعميل").fill("DEMO_HANDOFF");
  await click("إتاحة للمراجعة");
  await p.locator(".submitted").filter({ hasText: "DEMO_HANDOFF" }).waitFor();
  await p.locator(".reviewNav .outline").click();
  await click("اعتماد النسخة");
  await click("تأكيد الاعتماد");
  await p.getByText("تم الاستلام").waitFor();
  await p.goto("/portal/6");
  await p.locator(".phaseStrip").getByText("تم الاستلام").waitFor();
  await p.goto("/portal/4");
  await p.getByText("منتهي الصلاحية").waitFor();
  assert.equal(await button(approve).count(), 0);
  await p.goto("/reports");
  await p.getByText("أُنجزت مهمة", { exact: false }).first().waitFor();
  await click("إعادة ضبط العينة");
  await click("تأكيد إعادة الضبط");
  await p.locator(".record").first().waitFor();
  for (const w of [768, 390, 360, 1440]) {
    await size(w);
    await fit("ar-" + w);
    await click("EN");
    await fit("en-" + w);
    await click("عربي");
  }
  await size(390);
  await p.locator(".record").first().click();
  await fit("mobile-detail");
  await click("إنشاء عرض سعر");
  await fit("mobile-quote");
  const price = p.locator(".item input[type=number]").nth(1);
  await price.fill("350");
  await click("معاينة حية");
  await p.locator(".proof").getByText(/720/).waitFor();
  await fit("mobile-live");
  await click("متابعة التحرير");
  assert.equal(await price.inputValue(), "350");
  await price.fill("250");
  await click("إرسال للبوابة");
  await click("فتح بوابة العميل");
  await fit("mobile-portal");
  await click(approve);
  await click("العودة كمدير");
  await click("إنهاء");
  await p.getByText("25%", { exact: true }).waitFor();
  await fit("mobile-project");
  await click("فتح بوابة العميل");
  await p.reload();
  await p.getByText("25%", { exact: true }).waitFor();
  await p.goBack();
  await p.locator(".task").first().waitFor();
  await p.goto("/team");
  await p.getByText("قالب المشاريع الجديدة").waitFor();
  await p.goto("/pipeline");
  await click("فرصة جديدة");
  await p.getByLabel("اسم الفرصة").fill("Demo 9");
  await click("حفظ الفرصة");
  await p.locator(".record").filter({ hasText: "Demo 9" }).click();
  await p.locator(".detail").getByRole("heading", { name: "Demo 9" }).waitFor();
  await click("تعديل الفرصة");
  await p.locator("dialog select").last().selectOption("1");
  await click("حفظ الفرصة");
  await p.locator(".history b").getByText("تأهيل").waitFor();
  await fit("mobile-history");
  await click("الأقسام");
  await p.locator("dialog").getByText("التقويم").click();
  await p.locator(".appointment").first().waitFor();
  await fit("calendar-390");
  await size(360);
  await fit("calendar-360");
  await click("EN");
  await fit("calendar-en-360");
  await click("عربي");
  await size(768);
  await fit("calendar-768");
  await size(1440);
  await fit("calendar-1440");
  const title = () => p.locator(".calbar h2").innerText(),
    initial = await title();
  await click("التالي");
  assert.notEqual(await title(), initial);
  await click("التالي");
  await p.locator(".agenda .empty").waitFor();
  await click("السابق");
  await click("السابق");
  assert.equal(await title(), initial);
  await click("أسبوع");
  await fit("week-1440");
  await click("شهر");
  await p.getByLabel("مسؤول الموعد").selectOption("0");
  assert.ok(
    (await p.locator(".appointment small").allTextContents()).every((a) =>
      a.includes("سارة"),
    ),
  );
  await p.locator(".appointment input").first().check();
  const download = p.waitForEvent("download");
  await click("ICS (1)");
  const file = await readFile(await (await download).path(), "utf8");
  assert.equal(file.match(/BEGIN:VEVENT/g).length, 1);
  assert.ok(!/PRIVATE|DESCRIPTION|ATTENDEE/.test(file));
  await p.getByLabel("مسؤول الموعد").selectOption("-1");
  await p.getByLabel("تصفية حسب السجل").selectOption("5");
  await other.goto("/portal/5");
  await other.locator(".task").first().waitFor();
  const old = await other.locator(".task small").first().innerText();
  await click("إعادة جدولة تحليل المتطلبات");
  const input = p.locator("dialog input");
  await input.fill(day(7));
  await p.locator("dialog [role=alert]").waitFor();
  assert.ok(await button("حفظ الموعد").isDisabled());
  await fit("calendar-conflict");
  await input.fill(day(1));
  await click("حفظ الموعد");
  await button("تراجع").waitFor();
  await other.waitForFunction(
    (v) => document.querySelector(".task small")?.innerText !== v,
    old,
  );
  assert.ok(!(await other.innerText("body")).includes("سارة علي"));
  await fit("calendar-undo");
  await click("تراجع");
  await other.waitForFunction(
    (v) => document.querySelector(".task small")?.innerText === v,
    old,
  );
  await p.reload();
  await p.locator(".appointment").first().waitFor();
  await p.goto("/reports");
  await p.locator(".stalled").first().waitFor();
  await fit("stalled");
  await p.locator(".stalled").first().click();
  await p.locator(".history").waitFor();
  await p.goto("/projects/1");
  await p.locator(".task").first().waitFor();
  await size(768);
  await fit("project-768");
  await size(360);
  await fit("project-360");
  await click("EN");
  await fit("project-en-360");
  await size(1440);
  await fit("project-en-1440");
  await p.locator(".person").click();
  await p.locator("dialog button").filter({ hasText: "Omar" }).click();
  await p.goto("/projects/5").then(() => {});
  await p.locator(".workTable").waitFor();
  await p.locator(".person").click();
  await p.locator("dialog button").filter({ hasText: "Omar" }).click();
  await p.locator(".record").filter({ hasText: "Product launch" }).click();
  assert.equal(await p.locator(".workTable select:enabled").count(), 0);
  await click("Calendar");
  await p.locator(".calendar").waitFor();
  await fit("calendar-en-1440");
  assert.deepEqual(errors, []);
  console.log("smoke passed");
} finally {
  console.log(errors);
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
