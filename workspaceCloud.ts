import { mountCloud } from "./cloud/client.ts";
import { transact } from "./store.ts";
import type { Data } from "./domain.ts";

let host: HTMLElement | null = null;
let enabled = false;
function permitted() {
  return enabled && location.pathname.split("/")[1] !== "portal";
}
function guard() {
  if (!permitted()) throw Error("403");
}
async function replace(data?: Data) {
  guard();
  await transact((target) => {
    guard();
    // Start from a clean object so omitted optional fields never survive a restore.
    if (data) {
      for (const k of Object.keys(target)) Reflect.deleteProperty(target, k);
      Object.assign(target, data);
    }
  }, true);
}
export function syncCloud(manager: boolean) {
  enabled = manager;
  if (!permitted()) {
    host?.shadowRoot?.querySelector("dialog")?.close();
    host?.remove();
    return;
  }
  if (host) {
    if (!host.isConnected) document.body.append(host);
    return;
  }
  mountCloud({
    async capture() {
      guard();
      const { captureDemo } = await import("./workspace.ts");
      const data = await transact();
      guard();
      try {
        return captureDemo(data);
      } catch (e) {
        throw Error(e instanceof Error && e.message === "413" ? "413" : "422");
      }
    },
    async restore(value) {
      guard();
      const { readWorkspace } = await import("./workspace.ts");
      await replace(readWorkspace(value));
    },
    reset: () => replace(),
    summary: (data: Data) =>
      document.documentElement.lang === "ar"
        ? "الفرص المحفوظة · " + data.deals.length
        : "Saved deals · " + data.deals.length,
  });
  host = document.getElementById("labs-cloud");
  const dialog = host?.shadowRoot?.querySelector("dialog");
  if (dialog) {
    const notice = document.createElement("p");
    dialog.querySelector("section")?.before(notice);
    dialog.addEventListener("toggle", () => {
      notice.textContent =
        document.documentElement.lang === "ar"
          ? "استخدم بيانات وهمية فقط. الاستعادة تستبدل بيانات الجهاز. لا تشمل النسخة ملاحظات التواصل والفريق والوقت والملاحظات الخاصة وأسباب عكس الدفعات."
          : "Use fictional data only. Restore replaces local data. Contact notes, team messages, time notes, private notes and payment reversal reasons are excluded.";
    });
  }
  host?.shadowRoot?.addEventListener(
    "click",
    (event) => {
      if (!permitted()) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true,
  );
}
