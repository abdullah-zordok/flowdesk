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
    reducedMotion: "reduce",hasTouch:true,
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
      path: resolve(process.env.FLOW_EVIDENCE || "qa/round4", name + ".png"),
      fullPage: true,
      animations: "disabled",
    });
  };
  const submit = async (content, changes) => {
    await team.getByLabel("محتوى التسليم للعميل").fill(content);
    if (changes)
      await team.getByLabel("ما تغيّر عن النسخة السابقة").fill(changes);
    await team.getByLabel("ملاحظة داخلية للفريق").fill("TEAM_INTERNAL_ONLY");
    await press(team, "إتاحة للمراجعة");
    await see(team, ".submitted", content);
  };
  const approve = async (page, comment) => {
    await press(page, "اعتماد النسخة");
    await page.getByLabel("تعليق اختياري").fill(comment);
    await press(page, "تأكيد الاعتماد");
    await see(team, ".responseBlock", comment);
  };
  await team.goto("/quotes/1?kit=0");
  await press(team, "إرسال للبوابة");
  await btn(team, "فتح بوابة العميل").waitFor();
  await client.goto("/portal/1");
  await press(client, "اعتماد العرض");
  await client.locator(".phaseStrip").waitFor();
  await team.goto("/projects/1");
  await press(team, "إدارة التسليم");
  assert.equal(await team.locator(".versionEditor").count(), 0);
  await press(team, "مهام المشروع");
  for (let n = 1; n <= 6; n++) {
    await press(team, "إنهاء");
    await team.waitForFunction(
      (i) => document.querySelectorAll(".workTable .s2").length === i,
      n,
    );
  }
  await press(team, "إدارة التسليم");
  await press(client, "مراجعة التسليم");
  await submit(
    "تبدأ الرحلة من الصفحة الرئيسية، ثم قائمة الخدمات، ثم نموذج طلب عرض السعر.",
  );
  await peer.goto("/portal/1?review=1");
  await press(peer, "اعتماد النسخة");
  await press(client, "طلب تعديلات");
  assert.ok(await btn(client, "تأكيد طلب التعديل").isDisabled());
  await client
    .getByLabel("التعديلات المطلوبة")
    .fill("أضيفوا البحث قبل قائمة الخدمات، واختصروا نموذج الطلب إلى خطوتين.");
  await press(client, "تأكيد طلب التعديل");
  await see(team, ".responseBlock", "أضيفوا البحث");
  await peer.locator("main dialog [role=alert]").waitFor();
  assert.equal(await btn(peer, "تأكيد الاعتماد").count(), 0);
  assert.equal(await btn(team, "المرحلة التالية").count(), 0);
  await press(team,"تصنيف التعديل");
  await press(team,"ضمن الاتفاق · دون تغيير السعر والموعد");
  await btn(team,"تراجع عن التصنيف").waitFor();
  await press(team,"مراجعة المرحلة");
  const revised =
    "يبدأ الزائر بالبحث عن الخدمة من الصفحة الرئيسية أو تصفح قائمة الخدمات، ثم يختار الخدمة ويُكمل الطلب في خطوتين.";
  await team.getByLabel("محتوى التسليم للعميل").fill(revised);
  assert.ok(await btn(team, "إتاحة للمراجعة").isDisabled());
  const summary =
    "أضفنا البحث المباشر، وجمعنا بيانات التواصل وتفاصيل الطلب في خطوتين.";
  await team.getByLabel("ما تغيّر عن النسخة السابقة").fill(summary);
  await capture(team, "editor", 1440);
  await submit(revised, summary);
  await see(client, ".submitted", "يبدأ الزائر");
  assert.equal(await btn(peer, "تأكيد الاعتماد").count(), 0);
  await peer.keyboard.press("Escape");
  await client.reload();
  await see(client, ".delta", "أضفنا البحث");
  assert.ok(!(await client.innerText("body")).includes("TEAM_INTERNAL_ONLY"));
  await capture(client, "desktop", 1440);
  await capture(client, "tablet", 768);
  await capture(client, "mobile", 390);
  await capture(client, "compact", 360);
  await client.locator("summary").click();
  await capture(client, "feature-mobile", 390);
  assert.ok(
    await client.evaluate(
      () =>
        document.querySelector(".reviewActions").getBoundingClientRect().top >=
        document.querySelector(".compare").getBoundingClientRect().bottom,
    ),
  );
  await capture(client, "feature", 1440);
  await client.locator("summary").click();
  await press(client, "EN");
  for (const width of [1440, 768, 390, 360])
    await capture(client, "en-" + width, width);
  await press(client, "Request changes");
  await client.getByLabel("Requested changes").fill("Example feedback");
  await capture(client, "dialog-en-360", 360);
  await client.keyboard.press("Escape");
  await press(client, "عربي");
  await client.setViewportSize({ width: 1440, height: 900 });
  await client.getByLabel("النسخة المعروضة").selectOption({ index: 0 });
  await see(client, ".submitted", "تبدأ الرحلة");
  assert.equal(await btn(client, "اعتماد النسخة").count(), 0);
  await client.getByLabel("النسخة المعروضة").selectOption({ index: 1 });
  for (const p of [client, peer]) {
    await press(p, "اعتماد النسخة");
    await p.getByLabel("تعليق اختياري").fill("اعتمدنا مسار البحث الجديد.");
  }
  const forms = await Promise.all(
    [client, peer].map((p) => p.locator("main dialog form").elementHandle()),
  );
  await Promise.all(
    forms.map((f) =>
      f.evaluate((e) => {
        if (e.isConnected) e.requestSubmit();
      }),
    ),
  );
  await see(team, ".responseBlock", "اعتمدنا مسار");
  await client.reload();
  await see(client, ".responseBlock", "معتمدة");
  assert.equal(await client.locator(".timelineGroup").count(), 2);
  assert.equal(await client.locator(".timelineGroup .timelineRow").count(), 4);
  assert.equal(await btn(client, "اعتماد النسخة").count(), 0);
  await capture(client, "arabic", 1440);
  await peer.close();
  await client.locator(".handoffLink").tap();
  await client.locator(".handoff").waitFor();
  const record=await client.locator(".handoff").innerText();
  assert.match(record,/V2/);
  await client.emulateMedia({media:"print"});
  assert.equal(await client.locator("button:visible, header:visible, .workspaceNotice:visible").count(),0);
  assert.doesNotMatch(await client.locator("body").ariaSnapshot(),/TEAM_INTERNAL_ONLY/);
  await client.emulateMedia({media:"screen"});
  await press(client,"مراجعة المرحلة");
  for (const [i, text] of [
    "تصميم الصفحات الرئيسية والخدمات وطلب العرض للجوال والكمبيوتر.",
    "ملفات التصميم ودليل التشغيل جاهزان للتسليم التجريبي.",
  ].entries()) {
    await press(team, "المرحلة التالية");
    await press(client, "المرحلة التالية");
    await submit(text);
    if (!i) await client.setViewportSize({ width: 390, height: 844 });
    await approve(
      client,
      i ? "تمت مراجعة الملفات واعتماد التسليم." : "تم اعتماد تصميم الصفحات.",
    );
  }
  await see(team, ".reviewCount", "تم الاستلام");
  await press(client, "ملخص المشروع");
  await client.reload();
  await see(client, ".phaseStrip", "تم الاستلام");
  assert.equal(await client.locator(".phaseLinks .b3").count(), 3);
  assert.ok(
    !/TEAM_INTERNAL_ONLY|سارة علي|عمر حسن|لينا سعد/.test(
      await client.innerText("body"),
    ),
  );
  await capture(client, "result", 1440);
  await capture(client, "result-mobile", 390);
  await team.goto("/projects/1");
  await team.locator(".workTable").waitFor();
  assert.equal(await team.locator(".workTable select:enabled").count(), 0);
  await team.goto("/projects/1?review=1");
  await see(team, ".private", "TEAM_INTERNAL_ONLY");
  await client.goto("/portal/1?review=1");
  await see(client, ".timeline", "أضيفوا البحث");
  assert.equal(await client.locator(".private").count(), 0);
  assert.deepEqual(errors, []);
  console.log("Round 4 passed");
} finally {
  console.log(errors);
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
