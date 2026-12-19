import { seed, day } from "../domain.ts";
import { publishVersion, reviewVersion } from "../reviews.ts";
import {
  revision,
  requestScope,
  propose,
  decideScope,
  classifyFeedback,
} from "../scope.ts";
import { chromium } from "playwright";
import { startLocal } from "../local.mjs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
const folder = resolve(process.env.FLOW_EVIDENCE || "qa/deliveries");
mkdirSync(folder, { recursive: true });
const { app, url: baseURL } = await startLocal();
let b;
try {
  const executablePath = resolve(
    process.env.LOCALAPPDATA || ".",
    "ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-win64/chrome-headless-shell.exe",
  );
  b = await chromium.launch(
    existsSync(executablePath) ? { executablePath } : {},
  );
  const p = await b.newPage({
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(4500);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().tap();
  async function matrix(name) {
    for (const lang of ["ar", "en"]) {
      if (lang === "en") await click("EN");
      for (const width of [360, 390, 768, 1440]) {
        await p.setViewportSize({ width, height: width === 1440 ? 900 : 844 });
        await p.evaluate(() => document.fonts.ready);
        await p.waitForTimeout(120);
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
          lang + width + name,
        );
        await p.screenshot({
          fullPage: true,
          animations: "disabled",
          path: folder + "/" + name + "-" + lang + width + ".png",
        });
      }
      if (lang === "en") await click("عربي");
    }
    await p.setViewportSize({ width: 360, height: 844 });
  }
  await p.goto("/billing?filter=1");
  await click("تسجيل دفعة");
  const dialog = p.locator("main dialog");
  await dialog.locator("input").first().fill("12");
  await dialog.locator("input").nth(1).fill("PAYMENT-MARKER");
  await dialog.locator(".primary").tap();
  const entry = p.locator(".entry").filter({ hasText: "PAYMENT-MARKER" });
  await entry.locator(".actions button").last().tap();
  await dialog.locator("textarea").fill("QA test");
  await dialog.locator(".primary").tap();
  await entry.locator("p.red").waitFor();
  await p.goto("/projects/5");
  await p.locator(".workTable").waitFor();
  for (let i = 0; i < 4; i++) {
    const end = p.getByRole("button", { name: "إنهاء", exact: true }).first();
    if (!(await end.count())) break;
    await end.tap();
    await p.waitForFunction(
      (n) => document.querySelectorAll(".workTable .s2").length >= n,
      i + 1,
    );
  }
  await p.goto("/projects/5?review=1");
  const publish = async (n) => {
    await p
      .getByLabel("محتوى التسليم للعميل")
      .fill("تسليم تجريبي · Demo handoff V" + n);
    if (n > 1)
      await p
        .getByLabel("ما تغيّر عن النسخة السابقة")
        .fill("أضفنا البحث · Search added");
    await p.getByLabel("ملاحظة داخلية للفريق").fill("NOTE-MARKER");
    await click("إتاحة للمراجعة");
    await p
      .locator(".submitted")
      .filter({ hasText: "V" + n })
      .waitFor();
  };
  const privacy = async () => {
    assert.doesNotMatch(
      await p.locator("body").ariaSnapshot(),
      /PAYMENT-MARKER|NOTE-MARKER|FOLLOW-MARKER/,
    );
    assert.doesNotMatch(
      await p.locator("body").innerText(),
      /PAYMENT-MARKER|NOTE-MARKER|FOLLOW-MARKER/,
    );
    assert.equal(await p.locator("#labs-cloud").count(), 0);
  };
  await publish(1);
  await p.goto("/portal/5?review=1");
  await click("طلب تعديلات");
  await dialog.locator("textarea").fill("إضافة البحث · Add search");
  await click("تأكيد طلب التعديل");
  await p.locator(".responseBlock").waitFor();
  await privacy();
  await p.goto("/deliveries");
  await p.locator(".deliveryTools button").first().tap();
  await dialog.locator("textarea").fill("FOLLOW-MARKER");
  await p.evaluate(() => {
    const old = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      IDBObjectStore.prototype.put = old;
      throw Error("simulated fail");
    };
  });
  await dialog.locator(".primary").tap();
  await dialog.locator("[role=alert]").waitFor();
  await dialog.locator(".primary").tap();
  await dialog.waitFor({ state: "hidden" });
  await matrix("queue");
  await p.locator("#filter-client").selectOption("0");
  await p.locator("#filter-owner").selectOption("1");
  await p.locator("#filter-status").selectOption("0");
  await p.locator("#filter-next").selectOption("0");
  await p.locator("#filter-due").selectOption("3");
  assert.equal(await p.locator(".deliveryGrid tbody tr").count(), 0);
  await p.locator("#filter-due").selectOption("");
  await p.reload();
  await p.locator("#delivery-5-0").waitFor();
  assert.equal(await p.locator(".deliveryGrid tbody tr").count(), 1);
  await click("تصنيف التعديل");
  await p.locator(".feedbackPage input").first().fill("50");
  await matrix("change");
  await p.locator(".feedbackPage form button").tap();
  await click("إلغاء مسودة الملحق");
  await click("ضمن الاتفاق · دون تغيير السعر والموعد");
  await p
    .locator(".feedbackPage h2")
    .filter({ hasText: "ضمن الاتفاق" })
    .waitFor();
  await click("مراجعة المرحلة");
  await publish(2);
  await p.reload();
  await p.locator(".submitted").filter({ hasText: "V2" }).waitFor();
  await p.goto("/portal/5?review=1");
  await click("اعتماد النسخة");
  await click("تأكيد الاعتماد");
  await p.locator(".handoffLink").tap();
  await p.locator(".handoff").waitFor();
  await p.reload();
  const url = p.url(),
    record = await p.locator(".handoff").innerText();
  await privacy();
  await matrix("record");
  await p.emulateMedia({ media: "print" });
  await privacy();
  assert.equal(
    await p
      .locator(
        "button:visible,header:visible,footer:visible,.workspaceNotice:visible",
      )
      .count(),
    0,
  );
  await p.pdf({ path: folder + "/handoff.pdf" });
  await p.emulateMedia({ media: "screen" });
  await p.goto("/projects/5?scope=latest");
  await p.locator(".scopeNew textarea").fill("New scope");
  await p.locator(".scopeNew .primary").tap();
  await p.locator(".proposalForm").waitFor();
  await p.goto(url);
  assert.equal(await p.locator(".handoff").innerText(), record);
  await p.goto("/portal/5");
  await p.locator(".balance").waitFor();
  await privacy();
  assert.equal(
    await p.locator(".balance progress").getAttribute("value"),
    "18000",
  );
  assert.equal(
    await p.locator(".balance progress").getAttribute("max"),
    "54000",
  );
  // Use another empty browser context for legacy and post-contract snapshots.
  const q = await b.newPage({
    baseURL,
    reducedMotion: "reduce",
    viewport: { width: 390, height: 844 },
  });
  q.setDefaultTimeout(5000);
  q.on("pageerror", (e) => errors.push(e.message));
  await q.goto("/deliveries");
  await q.locator("#delivery-6-0").waitFor();
  const install = (state) =>
    q.evaluate(
      (source) =>
        new Promise((ok, fail) => {
          const open = indexedDB.open("flowdesk", 1);
          open.onerror = () => fail(open.error);
          open.onsuccess = () => {
            const db = open.result,
              tx = db.transaction("workspace", "readwrite");
            tx.objectStore("workspace").put(source, 1);
            tx.oncomplete = () => {
              db.close();
              ok(true);
            };
            tx.onabort = () => fail(tx.error);
          };
        }),
      state,
    );
  const old = seed();
  Object.assign(old.deals[5], {
    delivery: "Old handoff",
    response: "Old feedback",
    done: true,
  });
  await install(old);
  await q.reload();
  await q.locator("#delivery-6-0").waitFor();
  assert.equal(await q.locator(".deliveryTools").count(), 0);
  await q.locator("#delivery-6-0").click();
  await q.getByText(/Old feedback/).waitFor();
  assert.equal(
    await q
      .locator(".deliveryTools,.handoffLink,.reviewActions button")
      .count(),
    0,
  );
  const data = seed(),
    d = data.deals[5];
  const first = publishVersion(data, 6, 0, null, {
    content: "V1",
    changes: "",
    privateNote: "",
  });
  reviewVersion(data, 6, 0, first, "changes", "Refine");
  classifyFeedback(data, 6, revision(d), 0, first, "included");
  const second = publishVersion(data, 6, 0, first, {
    content: "V2",
    changes: "Refined",
    privateNote: "",
  });
  reviewVersion(data, 6, 0, second, "approved", "OK");
  await install(data);
  await q.goto("/handoff/6?key=" + second + "&quote=1");
  const handoff = await q.locator(".handoff").innerText();
  requestScope(data, 6, revision(d), "team", "Additional work");
  propose(data, 6, revision(d), 0, {
    output: "Extra",
    steps: [{ title: "Extra", hours: 1 }],
    price: 10000,
    due: day(90),
    owner: 1,
    dep: 3,
    privateNote: "",
  });
  decideScope(data, 6, revision(d), d.requests[0].versions[0].key, true, "OK");
  await install(data);
  await q.reload();
  assert.equal(await q.locator(".handoff").innerText(), handoff);
  await q.goto("/changes/6?key=" + first);
  await q
    .locator("aside.feedbackQuote")
    .filter({ hasText: "العقد الحالي" })
    .waitFor();
  assert.match(await q.locator("aside.feedbackQuote").innerText(), /640/);
  await q.evaluate(() => document.fonts.ready);
  await q.screenshot({
    animations: "disabled",
    path: folder + "/history-current.png",
    fullPage: true,
  });
  assert.deepEqual(errors, []);
  console.log("Matrix, post-approval request, privacy, save retry and Q5 PASS");
} finally {
  await b?.close();
  await new Promise((done) => app.httpServer.close(done));
}
