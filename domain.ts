import {
  type Request as ScopeRequest,
  type Amendment,
  publicRequests,
  contract,
  validateScope,
} from "./scope.ts";
import { validateTime, type Ledger } from "./time.ts";
import { overview, validateReviews, type Review } from "./reviews.ts";
import { plan, type Scope } from "./catalog.ts";
export type Payment = {
  ref: string;
  amount: number;
  time: number;
  voided?: { reason: string; time: number };
};
export type Account = { due: string; entries: Payment[]; revision: number };
export type Label = string | [string, string];
import { publicQuote, quoteComparison } from "./quoteDiff.ts";
export type Line = {
  lineId?: string;
  scope?: Scope;
  title: Label;
  qty: number;
  price: number;
};
export type Quote = {
  bundle?: Label;
  v: number;
  lines: Line[];
  off: number;
  until: string;
  note: string;
  terms: Label;
  state: "draft" | "sent" | "changes" | "accepted";
  reply: string;
};
export type Portion = { date: string; hours: number };
export function validParts(
  parts: Portion[],
  end: string,
  hours: number,
  allowMerged = false,
) {
  return (
    Array.isArray(parts) &&
    parts.length >= (allowMerged ? 1 : 2) &&
    parts.length <= 96 &&
    parts.at(-1)?.date === end &&
    parts.every(
      (x, i) =>
        validDate(x.date) &&
        day(0, Date.parse(x.date)) === x.date &&
        (!i || parts[i - 1].date < x.date) &&
        typeof x.hours === "number" &&
        integer(x.hours * 4, 96, 1),
    ) &&
    parts.reduce((sum, p) => sum + p.hours, 0) === hours
  );
}
export type Task = {
  parts?: Portion[];
  amendment?: number;
  hours?: number;
  workDay?: string;
  fixed?: boolean;
  phase?: number;
  title: Label;
  owner: number;
  due: string;
  dep: number;
  status: number;
};
export type Deal = {
  requests?: ScopeRequest[];
  amendments?: Amendment[];
  reviews?: Review[];
  account?: Account;
  id: number;
  name: Label;
  client: number;
  owner: number;
  value: number;
  date: string;
  stage: number;
  since: string;
  history?: { stage: number; start: string; end: string }[];
  reason: string;
  quotes: Quote[];
  tasks: Task[];
  messages: string[];
  delivery: string;
  response: string;
  done: boolean;
  archived: boolean;
};
export type Data = {
  time?: Ledger;
  studio?: Task[];
  availability?: Record<string, number>;
  planRevision?: number;
  version: 1;
  deals: Deal[];
  notes: string[][];
  template: Task[];
  events: { time: number; id: number; text: Label }[];
};
export const clients: Label[] = [
  ["مدار للتقنية", "Madar Tech"],
  ["رِواق للتصميم", "Riwaq Design"],
  ["أفق العقارية", "Ufuq Realty"],
  ["نواة للتعليم", "Nawa Learning"],
];
export const contacts: Label[] = [
  ["خالد سعد", "Khalid Saad"],
  ["ريم فهد", "Reem Fahad"],
  ["فيصل ناصر", "Faisal Nasser"],
  ["هدى عمر", "Huda Omar"],
];
export const people: Label[] = [
  ["سارة علي", "Sara Ali"],
  ["عمر حسن", "Omar Hasan"],
  ["لينا سعد", "Lina Saad"],
];
export const day = (delta = 0, now = Date.now()) =>
  new Date(now + 10800000 + delta * 86400000).toISOString().slice(0, 10);
export const age = (date: string) =>
  Math.round((Date.parse(day()) - Date.parse(date)) / 86400000);
function check(ok: unknown): asserts ok {
  if (!ok) throw Error("invalid");
}
const integer = (n: number, max: number, min = 0) =>
  Number.isInteger(n) && n >= min && n <= max;
export function subtotal(l: Line) {
  check(
    integer(l.price, 100000000) &&
      integer(l.qty, 100000, 1) &&
      String(l.title).trim(),
  );
  return Math.floor((l.qty * l.price + 50) / 100);
}
export function total(q: Quote) {
  check(integer(q.off, 100) && q.lines.length > 0 && q.lines.length <= 50);
  return Math.floor(
    (q.lines.reduce((a, l) => a + subtotal(l), 0) * (100 - q.off) + 50) / 100,
  );
}
export const fresh = (): Quote => ({
  v: 1,
  lines: [
    { title: ["تصميم الواجهات", "Interface design"], price: 25000, qty: 200 },
    {
      title: ["تسليم ملفات التصميم", "Design handoff"],
      price: 10000,
      qty: 100,
    },
  ],
  off: 10,
  until: day(14),
  note: "",
  terms: [
    "التسليم وفق خطة المشروع المتفق عليها.",
    "Delivery follows the agreed project plan.",
  ],
  state: "draft",
  reply: "",
});
export const latest = (d: Deal) => d.quotes.at(-1);
export const expired = (q: Quote) => q.state !== "accepted" && q.until < day();
export const progress = (tasks: Task[]) =>
  tasks.length
    ? Math.round(
        (tasks.filter((t) => t.status === 2).length * 100) / tasks.length,
      )
    : null;
export function log(s: Data, id: number, text: Label) {
  s.events.unshift({ time: Date.now(), id, text });
}
export function transition(d: Deal, stage: number) {
  if (d.stage === stage) return;
  check(
    integer(stage, 4) &&
      d.stage !== 3 &&
      (stage !== 3 || latest(d)?.state === "accepted"),
  );
  (d.history ??= []).push({ stage: d.stage, start: d.since, end: day() });
  d.stage = stage;
  d.since = day();
}
export function save(s: Data, d: Deal, q: Quote, send: boolean) {
  const old = latest(d);
  check(
    d.stage < 3 &&
      q.v === (old?.v ?? 0) + (old?.state === "draft" ? 0 : 1) &&
      q.until &&
      (!send || !expired(q)),
  );
  d.value = total(q);
  if (old?.state === "draft") d.quotes.pop();
  d.quotes.push({
    ...structuredClone(q),
    lines: structuredClone(q.lines).map((x) => ({
      ...x,
      lineId: x.lineId || crypto.randomUUID(),
    })),
    state: send ? "sent" : "draft",
    reply: "",
  });
  transition(d, 2);
  log(
    s,
    d.id,
    send
      ? ["أُرسل العرض للبوابة", "Quote sent to portal"]
      : ["حُفظت المسودة", "Draft saved"],
  );
}
export function decide(s: Data, d: Deal, v: number, comment?: string) {
  const q = latest(d);
  check(d.stage === 2 && q && q.v === v && q.state === "sent" && !expired(q));
  if (comment !== undefined) {
    check(comment.trim());
    q.reply = comment;
    q.state = "changes";
    log(s, d.id, ["طلب العميل تعديلات", "Changes requested"]);
    return;
  }
  q.state = "accepted";
  transition(d, 3);
  const scoped = plan(q, day);
  d.tasks = scoped.length
    ? scoped
    : s.template.map((t, i) => ({ ...t, due: day(i * 2 + 1) }));
  d.account = { due: day(14), revision: 0, entries: [] };
  log(s, d.id, [
    "اعتُمد العرض وأُنشئ المشروع",
    "Quote accepted and project created",
  ]);
}
export function updateTask(
  tasks: Task[],
  i: number,
  t: Task,
  checkDates = true,
) {
  check(
    tasks[i] &&
      integer(t.owner, 2) &&
      integer(t.status, 2) &&
      t.title.toString().trim() &&
      t.due,
  );
  if (checkDates && tasks[i].fixed)
    check(
      t.owner === tasks[i].owner &&
        t.due === tasks[i].due &&
        t.workDay === tasks[i].workDay,
    );
  if (t.parts)
    check(
      validParts(t.parts, t.workDay!, t.hours!, true) && t.workDay! <= t.due,
    );
  if (checkDates && tasks[i].parts)
    check(
      t.owner === tasks[i].owner &&
        JSON.stringify(t.parts) === JSON.stringify(tasks[i].parts),
    );
  const next = tasks.slice();
  next[i] = t;
  next.forEach((task, k) => {
    if (checkDates && (i === k || task.dep === i) && task.dep !== -1)
      check(
        next[task.dep]?.due <= task.due &&
          (next[task.dep].workDay ?? next[task.dep].due) <=
            (task.parts?.[0].date ?? task.workDay ?? task.due),
      );
    const seen = new Set([k]);
    for (let j = task.dep; j !== -1; j = next[j].dep) {
      check(next[j] && !seen.has(j) && (!task.status || next[j].status === 2));
      seen.add(j);
    }
  });
  tasks[i] = t;
}
export function make(id: number, name: Label, client: number): Deal {
  return {
    id,
    name,
    client,
    owner: 0,
    value: 0,
    date: day(),
    stage: 0,
    since: day(),
    reason: "",
    quotes: [],
    tasks: [],
    messages: [],
    delivery: "",
    response: "",
    done: false,
    archived: false,
  };
}
export function planningStart() {
  const weekday = new Date(day()).getUTCDay();
  return day(weekday >= 5 ? 7 - weekday : -weekday);
}
export function seed(): Data {
  const template: Task[] = (
    [
      ["تحليل المتطلبات", "Requirements"],
      ["التوجه البصري", "Art direction"],
      ["تصميم الواجهات", "Interface design"],
      ["المراجعة والتسليم", "Review and handoff"],
    ] as Label[]
  ).map((title, i) => ({
    title,
    owner: [0, 1, 2, 0][i],
    status: 0,
    dep: i - 1,
    due: day(i + 1),
  }));
  const s: Data = {
    version: 1,
    template,
    notes: [[], [], [], []],
    events: [],
    deals: [],
  };
  const names: Label[] = [
    ["تصميم منصة الخدمات", "Service platform"],
    ["تطوير الهوية البصرية", "Visual identity"],
    ["موقع المشاريع السكنية", "Residential website"],
    ["منصة الدورات", "Course platform"],
    ["صفحة إطلاق المنتج", "Product launch page"],
    ["دليل العلامة التجارية", "Brand guidelines"],
    ["بوابة الملاك", "Owner portal"],
    ["تطبيق الطلاب", "Student app"],
  ];
  names.forEach((name, i) => {
    const d = make(i + 1, name, i % 4);
    s.deals.push(d);
    d.owner = i % 3;
    d.value = [12500, 8200, 540, 540, 540, 540, 19000, 4500][i] * 100;
    d.date = day([0, 0, 2, -1, -2, -5, 1, 3][i]);
    d.stage = [1, 0, 1, 1, 1, 1, 1, 4][i];
    if (i === 7) d.reason = "Budget";
    if (i >= 2 && i <= 5) {
      const q = fresh();
      save(s, d, q, true);
      if (i === 3) latest(d)!.until = day(-1);
      if (i >= 4) {
        decide(s, d, 1);
        d.tasks[0].due = day(-2);
        d.account!.due = day(i === 4 ? -1 : 3);
        d.account!.entries.push({
          ref: "SAMPLE-" + d.id,
          amount: i === 4 ? 18000 : total(q),
          time: Date.now(),
        });
        d.account!.revision = 1;
        if (i === 5) d.tasks.forEach((t) => (t.status = 2));
      }
    }
    d.history = [];
    d.since = day(-i - 1);
  });
  const start = planningStart();
  const at = (offset: number) => day(offset, Date.parse(start));
  s.studio = (
    [
      [0, 0, 3, "مراجعة دليل الهوية", "Brand guidelines review"],
      [0, 0, 5, "تجهيز عرض الاستوديو", "Studio pitch deck"],
      [1, 0, 2, "تدقيق مكتبة الرموز", "Icon library audit"],
      [2, 0, 4, "إعداد مواد الحملة", "Campaign assets"],
      [0, 1, 4, "مقابلات المستخدمين", "User interviews"],
      [1, 1, 6, "تنظيم ملفات التصميم", "Design file cleanup"],
      [2, 1, 3, "تقرير الزيارات", "Traffic report"],
      [0, 2, 2, "مراجعة العقود", "Contract review"],
      [1, 2, 5, "تحديث نظام التصميم", "Design system update"],
      [2, 2, 3, "تدقيق النصوص", "Copy review"],
      [2, 2, 4, "صور النشرة", "Newsletter imagery"],
      [1, 3, 3, "نماذج التفاعل", "Interaction studies"],
      [2, 3, 5, "خطة النشر", "Editorial plan"],
      [0, 4, 6, "ورشة التخطيط", "Planning workshop"],
      [2, 4, 2, "تجهيز الأرشيف", "Asset archive"],
    ] as [number, number, number, string, string][]
  ).map(([owner, n, hours, ar, en], i) => ({
    owner,
    hours,
    title: [ar, en],
    fixed: i === 13,
    workDay: at(n),
    due: at(4),
    dep: -1,
    status: 0,
  }));
  s.availability = { ["1@" + at(4)]: 0, ["0@" + at(2)]: 4 };
  s.deals[4].tasks.forEach((x, i) => (x.hours = [3, 2, 4, 2][i]));
  log(s, 2, ["أُضيفت فرصة جديدة", "Opportunity added"]);
  log(s, 1, ["انتقلت الفرصة إلى التأهيل", "Qualified opportunity"]);
  return s;
}
export function portal(d: Deal) {
  const q = latest(d);
  if (!q || q.state === "draft" || d.stage === 4) return null;
  return {
    name: d.name,
    client: d.client,
    q: publicQuote(q),
    comparison: quoteComparison(d, q.v, true),
    balance: d.stage === 3 && d.account ? balance(d) : undefined,
    tasks: d.tasks.map(({ title, status, due, phase }) => ({
      title,
      status,
      due,
      phase,
    })),
    requests: publicRequests(d),
    phases: overview(d),
    delivery: d.delivery,
    response: d.response,
    done: d.done,
  };
}
function validLabel(value: Label) {
  return (
    typeof value === "string" ||
    (Array.isArray(value) &&
      value.length === 2 &&
      value.every((x) => typeof x === "string"))
  );
}
function validDate(value: string) {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}
export function validate(s: Data) {
  check(
    s.version === 1 &&
      s.notes.length === 4 &&
      s.notes.every((n) => n.every((x) => typeof x === "string")) &&
      Array.isArray(s.events) &&
      new Set(s.deals.map((d) => d.id)).size === s.deals.length,
  );
  check(
    s.events.every(
      (e) =>
        Number.isFinite(e.time) &&
        s.deals.some((d) => d.id === e.id) &&
        validLabel(e.text),
    ),
  );
  const verify = (ts: Task[]) =>
    ts.forEach((t, i) => {
      check(validLabel(t.title) && validDate(t.due) && Number.isInteger(t.dep));
      check(
        (t.hours === undefined || integer(t.hours * 4, 96, 1)) &&
          (t.fixed === undefined || typeof t.fixed === "boolean") &&
          (t.workDay === undefined ||
            (validDate(t.workDay) && t.workDay <= t.due)),
      );
      updateTask(ts, i, t, false);
    });
  verify(s.template);
  if (s.studio !== undefined) verify(s.studio);
  if (s.planRevision !== undefined)
    check(Number.isSafeInteger(s.planRevision) && s.planRevision >= 0);
  if (s.availability !== undefined) {
    check(typeof s.availability === "object" && !Array.isArray(s.availability));
    for (const [key, h] of Object.entries(s.availability))
      check(
        /^[012]@/.test(key) && validDate(key.slice(2)) && integer(h * 4, 96),
      );
  }
  for (const d of s.deals) {
    check(
      integer(d.client, 3) &&
        integer(d.owner, 2) &&
        integer(d.stage, 4) &&
        d.name &&
        d.date &&
        Array.isArray(d.messages) &&
        (d.stage === 3) === (latest(d)?.state === "accepted"),
    );
    check(
      validDate(d.date) &&
        validDate(d.since) &&
        validLabel(d.name) &&
        Number.isSafeInteger(d.value) &&
        Number.isSafeInteger(d.id),
    );
    check(
      [d.reason, d.delivery, d.response, ...d.messages].every(
        (x) => typeof x === "string",
      ),
    );
    d.quotes.forEach((q, i) => {
      check(
        q.v === i + 1 &&
          validDate(q.until) &&
          ["draft", "sent", "changes", "accepted"].includes(q.state) &&
          validLabel(q.terms) &&
          typeof q.note === "string" &&
          typeof q.reply === "string" &&
          (!q.bundle || validLabel(q.bundle)) &&
          q.lines.every(
            (a) =>
              validLabel(a.title) &&
              (!a.scope ||
                (validLabel(a.scope.output) &&
                  integer(a.scope.days, 365, 1) &&
                  a.scope.steps.length > 0 &&
                  a.scope.steps.every(validLabel))),
          ),
      );
      total(q);
    });
    check(
      !d.history ||
        d.history.every(
          (h) =>
            integer(h.stage, 4) &&
            validDate(h.start) &&
            validDate(h.end) &&
            h.start <= h.end,
        ),
    );
    if (d.account) {
      const a = d.account;
      check(
        d.stage === 3 &&
          validDate(a.due) &&
          Number.isSafeInteger(a.revision) &&
          a.revision >= a.entries.length &&
          new Set(a.entries.map((x) => x.ref)).size === a.entries.length,
      );
      let active = 0;
      a.entries.forEach((x) => {
        check(
          validRef(x.ref) &&
            Number.isSafeInteger(x.amount) &&
            x.amount > 0 &&
            x.amount <= contract(d) &&
            Number.isFinite(x.time),
        );
        if (x.voided)
          check(
            Number.isFinite(x.voided.time) &&
              typeof x.voided.reason === "string" &&
              x.voided.reason.trim(),
          );
        else active += x.amount;
      });
      check(active <= contract(d));
    }
    verify(d.tasks);
    validateScope(d);
    validateReviews(d);
  }
  validateTime(s);
  return s;
}

export const validRef = (ref: string) => /^[A-Z0-9-]{3,32}$/.test(ref);
export function parseMoney(raw: string) {
  const value = raw.trim();
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(value)) return 0;
  const [whole, fraction = ""] = value.split(".");
  const n = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(n) ? n : 0;
}
export function balance(d: Deal) {
  const q = latest(d);
  check(d.stage === 3 && q?.state === "accepted");
  const amount = contract(d),
    paid =
      d.account?.entries.reduce((n, x) => n + (x.voided ? 0 : x.amount), 0) ??
      0;
  const remaining = amount - paid,
    due = d.account?.due;
  return {
    amount,
    paid,
    remaining,
    due,
    late: !!due && due < day() && remaining > 0,
  };
}
type Action =
  | { kind: "post"; ref: string; amount: number }
  | { kind: "void"; ref: string; reason: string }
  | { kind: "due"; date: string };
export function accountAction(
  s: Data,
  id: number,
  expected: number,
  action: Action,
) {
  const d = s.deals.find((a) => a.id === id);
  check(
    d &&
      d.stage === 3 &&
      latest(d)?.state === "accepted" &&
      (d.account?.revision ?? -1) === expected,
  );
  const a = d.account;
  if (action.kind === "due") {
    check(
      validDate(action.date) &&
        day(0, Date.parse(action.date)) === action.date &&
        action.date !== a?.due &&
        balance(d).remaining > 0,
    );
    d.account = {
      entries: a?.entries ?? [],
      revision: expected + 1,
      due: action.date,
    };
    log(s, id, ["تحديد الاستحقاق في " + action.date, "Due on " + action.date]);
    return;
  }
  check(a);
  const ref = action.ref.trim().toUpperCase();
  const existing = a.entries.find((x) => x.ref === ref);
  if (action.kind === "post") {
    check(
      !existing &&
        validRef(ref) &&
        Number.isSafeInteger(action.amount) &&
        action.amount > 0 &&
        action.amount <= balance(d).remaining,
    );
    a.entries.push({ ref, amount: action.amount, time: Date.now() });
    log(s, id, ["تسجيل دفعة تجريبية " + ref, "Demo payment recorded " + ref]);
  } else {
    check(
      existing &&
        !existing.voided &&
        action.reason.trim() &&
        action.reason.length <= 180,
    );
    existing.voided = { time: Date.now(), reason: action.reason.trim() };
    log(s, id, ["عكس دفعة تجريبية " + ref, "Demo payment reversed " + ref]);
  }
  a.revision++;
}
