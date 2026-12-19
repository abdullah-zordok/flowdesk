import {
  type Data,
  type Label,
  type Deal,
  type Quote,
  expired,
  people,
  type Task,
  progress,
  balance,
  planningStart,
} from "./domain.ts";
import { transact, listen } from "./store";
import {
  CalendarDays,
  Search,
  Columns3,
  Users,
  FolderKanban,
  Layers,
  Wallet,
  CalendarRange,
  UsersRound,
  ChartNoAxesCombined,
  Activity,
  Building2,
  BriefcaseBusiness,
  X,
  Menu,
  Globe2,
  Bell,
  ChevronDown,
  ExternalLink,
  ArrowLeft,
  ArrowRight,
  Printer,
  CircleAlert,
  CheckCircle2,
  Clock3,
  MessageSquareText,
  LockKeyhole,
  FileCheck2,
  ShieldCheck,
  Check,
  ChevronLeft as PhaseArrow,
  FileText,
  Timer,
  GitCompareArrows,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import React, {
  useRef,
  useEffect,
  useState as state,
  useLayoutEffect,
} from "react";
import { type ReviewPhase, annotate } from "./reviews.ts";
import { type Running, tick } from "./time.ts";
import { jobs } from "./workload.ts";
import { publicRequests, basis } from "./scope.ts";
import { syncCloud } from "./workspaceCloud.ts";

export let en = false,
  s: Data,
  actor = readRole(),
  path = "",
  id = 0,
  refresh = () => {},
  notify = (msg: string, error = false) => {},
  load = async () => {};
function readRole() {
  try {
    const v = Number(sessionStorage.getItem("fd-role"));
    return v === 1 || v === 2 ? v : 0;
  } catch {
    return 0;
  }
}
export function setRole(i: number) {
  actor = i;
  try {
    sessionStorage.setItem("fd-role", String(i));
  } catch {}
}
export const t = (a: string, b: string) => (en ? b : a);
export const l = (a: Label) => (typeof a === "string" ? a : a[+en]);
export const locale = () => t("ar-SA-u-ca-gregory-nu-latn", "en-GB");
// Each locale has only two variants. Reuse formatters, never formatted workspace data.
const dates: Intl.DateTimeFormat[] = [];
const currencies: Intl.NumberFormat[] = [];
export function date(v: string, long = false) {
  const format = (dates[2 * Number(en) + Number(long)] ??=
    new Intl.DateTimeFormat(locale(), {
      day: "numeric",
      month: long ? "long" : "short",
      ...(long ? { weekday: "long", year: "numeric" } : {}),
    }));
  const value = new Date(v + "T12:00Z");
  return Number.isFinite(value.getTime())
    ? format.format(value)
    : value.toString();
}
export function money(n: number) {
  const fractional = n % 100 !== 0;
  const format = (currencies[2 * Number(en) + Number(fractional)] ??=
    new Intl.NumberFormat(locale(), {
      style: "currency",
      currency: "SAR",
      minimumFractionDigits: fractional ? 2 : 0,
    }));
  return format.format(n / 100);
}
export function go(url: string) {
  notify("");
  history.pushState({}, "", url);
  window.scrollTo(0, 0);
  refresh();
}
export function find(data: Data, key: number) {
  const d = data.deals.find((x) => x.id === key);
  if (!d) throw Error();
  return d;
}
export async function change(
  fn: (data: Data) => void,
  next?: string,
  inlineFeedback = false,
) {
  try {
    s = await transact(fn);
    if (next) go(next);
    else refresh();
    if (!inlineFeedback) notify(t("تم الحفظ", "Saved"));
    return true;
  } catch {
    if (inlineFeedback) return false;
    notify(
      t(
        "تعذّر الحفظ. راجع القيم والتبعيات أو حدّث الصفحة.",
        "Cannot save. Check values and dependencies or reload.",
      ),
      true,
    );
    return false;
  }
}
export const edit = (
  d: Deal,
  fn: (x: Deal, data: Data) => void,
  next?: string,
) => change((data) => fn(find(data, d.id), data), next);
export const stages = () => [
  t("جديدة", "New"),
  t("تأهيل", "Qualified"),
  t("عرض سعر", "Quoted"),
  t("فوز", "Won"),
  t("خسارة", "Lost"),
];
export const statuses = () => [
  t("لم تبدأ", "To do"),
  t("قيد التنفيذ", "In progress"),
  t("مكتملة", "Completed"),
];
export const qstate = (q: Quote) =>
  expired(q)
    ? t("منتهي الصلاحية", "Expired")
    : {
        draft: t("مسودة", "Draft"),
        sent: t("بانتظار الاعتماد", "Awaiting approval"),
        accepted: t("معتمد", "Accepted"),
        changes: t("طلب تعديل", "Changes requested"),
      }[q.state];
const nav = () =>
  [
    ["today", t("اليوم", "Today"), CalendarDays],
    ["pipeline", t("الفرص", "Pipeline"), Columns3],
    ["clients", t("العملاء", "Clients"), Users],
    ["projects", t("المشاريع", "Projects"), FolderKanban],
    ["catalog", t("الكتالوج", "Catalog"), Layers],
    ["billing", t("المستحقات", "Receivables"), Wallet],
    ["calendar", t("التقويم", "Calendar"), CalendarRange],
    ["team", t("الفريق", "Team"), UsersRound],
    ["reports", t("التقارير", "Reports"), ChartNoAxesCombined],
  ] as const;
export function Avatar({ i }: { i: number }) {
  return <span className={"avatar a" + i}>{l(people[i])[0]}</span>;
}
export function Mark({ i }: { i: number }) {
  const Icon = [Activity, Building2, Columns3, BriefcaseBusiness][i];
  return (
    <span className={"mark a" + i}>
      <Icon size={21} />
    </span>
  );
}
export function Empty() {
  return (
    <p className="empty">{t("لا توجد سجلات هنا", "No matching records")}</p>
  );
}
export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    origin = useRef(document.activeElement);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => {
      el.close();
      if (origin.current instanceof HTMLElement) origin.current.focus();
    };
  }, []);
  return (
    <dialog ref={ref} onCancel={close} aria-label={title}>
      <div className="between">
        <h2>{title}</h2>
        <button type="button" aria-label={t("إغلاق", "Close")} onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Options({ items }: { items: Label[] }) {
  return items.map((p, i) => (
    <option key={i} value={i}>
      {l(p)}
    </option>
  ));
}
export function Events({ events }: { events: Data["events"] }) {
  return (
    <div className="events">
      {!events.length && <Empty />}
      {events.map((e, i) => (
        <button
          key={i}
          data-report={"event-" + e.id + "-" + e.time + "-" + i}
          onClick={() => go("/pipeline/" + e.id)}
        >
          <span className="dot" />
          <span>
            {l(e.text)}
            <small>{l(find(s, e.id).name)}</small>
          </span>
          <time>
            {new Date(e.time).toLocaleString(locale(), {
              timeZone: "Asia/Riyadh",
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
              hourCycle: "h23",
            })}
          </time>
        </button>
      ))}
    </div>
  );
}
export function Header() {
  const [menu, set] = state(""),
    guest = path === "portal" || path === "handoff";
  return (
    <header className={guest ? "guest" : ""}>
      <div className="bar">
        <button className="brand" onClick={() => go("/today")} dir="ltr">
          <img src="/brand/inverse.svg" alt="" width="28" height="28" />
          FlowDesk
        </button>
        {!guest && <span className="demo">{t("تجريبي", "Demo")}</span>}
        {guest ? (
          <strong>{t("بوابة العميل", "Client portal")}</strong>
        ) : (
          <>
            <button className="sections" onClick={() => set("sections")}>
              <Menu />
              {t("الأقسام", "Menu")}
            </button>
            <nav>
              {nav()
                .filter(([k]) => !actor || k !== "billing")
                .map(([k, n, I]) => (
                  <button
                    key={k}
                    aria-current={path === k ? "page" : undefined}
                    onClick={() => go("/" + k)}
                  >
                    <I />
                    {n}
                  </button>
                ))}
            </nav>
          </>
        )}
        <div className="grow" />
        <button
          onClick={() => {
            en = !en;
            notify("");
            try {
              localStorage.setItem("fd-l", en ? "en" : "ar");
            } catch {}
            refresh();
          }}
        >
          <Globe2 />
          {t("EN", "عربي")}
        </button>
        {!guest && (
          <>
            <button
              aria-label={t("الإشعارات", "Notifications")}
              disabled={!s}
              onClick={() => set("events")}
            >
              <Bell />
            </button>
            <button className="person" onClick={() => set("who")}>
              <Avatar i={actor} />
              <span>{l(people[actor])}</span>
              <ChevronDown />
            </button>
          </>
        )}
      </div>
      {menu && s && (
        <Dialog
          close={() => set("")}
          title={
            menu === "sections"
              ? t("الأقسام", "Sections")
              : menu === "events"
                ? t("آخر النشاطات", "Recent activity")
                : t("تبديل الدور التجريبي", "Switch demo role")
          }
        >
          {menu === "sections" ? (
            nav()
              .filter(([k]) => !actor || k !== "billing")
              .map(([k, n, I]) => (
                <button
                  className="wide"
                  key={k}
                  onClick={() => {
                    set("");
                    go("/" + k);
                  }}
                >
                  <I />
                  {n}
                </button>
              ))
          ) : menu === "events" ? (
            <div onClick={() => set("")}>
              <Events events={s.events.slice(0, 10)} />
            </div>
          ) : (
            people.map((p, i) => (
              <button
                key={i}
                className="wide"
                onClick={() => {
                  setRole(i);
                  set("");
                  go(i ? "/projects" : "/today");
                }}
              >
                <Avatar i={i} />
                {l(p)} · {i ? t("منفّذ", "Contributor") : t("مديرة", "Manager")}
              </button>
            ))
          )}
        </Dialog>
      )}
    </header>
  );
}
export function Badge({ d }: { d: Deal }) {
  return (
    <span className={"badge b" + d.stage}>
      <i />
      {stages()[d.stage]}
    </span>
  );
}
export function PortalButton({ d }: { d: Deal }) {
  return (
    <button className="outline" onClick={() => go("/portal/" + d.id)}>
      <ExternalLink />
      {t("فتح بوابة العميل", "Open client portal")}
    </button>
  );
}
export function Back({ url = "/today", text = t("عمل اليوم", "Today") }) {
  return (
    <button className="link back" onClick={() => go(url)}>
      {en ? <ArrowLeft /> : <ArrowRight />}
      {text}
    </button>
  );
}
export function Print() {
  return (
    <button className="outline" onClick={() => window.print()}>
      <Printer />
      {t("طباعة / PDF", "Print / PDF")}
    </button>
  );
}
export function Progress({ tasks }: { tasks: Pick<Task, "status">[] }) {
  const n = progress(tasks as Task[]);
  return (
    <div className="progress">
      <div className="between">
        <strong>{t("تقدم المشروع", "Project progress")}</strong>
        <b>{n === null ? t("لم تبدأ الخطة", "No plan yet") : n + "%"}</b>
      </div>
      <progress max="100" value={n || 0} />
    </div>
  );
}
export function PayFlag({ data: b }: { data: ReturnType<typeof balance> }) {
  return (
    <span
      className={
        "badge " + (b.late ? "b4" : !b.remaining ? "b3" : b.paid ? "b1" : "b0")
      }
    >
      {b.late ? <CircleAlert /> : !b.remaining ? <CheckCircle2 /> : <Clock3 />}
      {b.late
        ? t("متأخر", "Overdue")
        : !b.remaining
          ? t("مسدّد", "Settled")
          : b.paid
            ? t("جزئي", "Partial")
            : b.due
              ? t("مفتوح", "Open")
              : t("دون موعد", "Unscheduled")}
    </span>
  );
}
export function Summary({ data: b }: { data: ReturnType<typeof balance> }) {
  return (
    <section className="balance">
      <div className="between wrap">
        <strong>{t("ملخص الاستحقاق", "Balance summary")}</strong>
        <PayFlag data={b} />
      </div>
      <div className="sums">
        {[
          t("قيمة العرض", "Quote"),
          t("المدفوع", "Paid"),
          t("المتبقي", "Remaining"),
        ].map((n, i) => (
          <div key={n}>
            <small>{n}</small>
            <bdi>{money([b.amount, b.paid, b.remaining][i])}</bdi>
          </div>
        ))}
      </div>
      <progress
        aria-label={t("نسبة التحصيل", "Collected")}
        max={b.amount || 1}
        value={b.amount ? b.paid : 1}
      />
      <small>
        {b.due
          ? t("الاستحقاق في ", "Due ") + date(b.due, true)
          : t("لم يحدّد موعد بعد", "Due date unset")}{" "}
        · {t("محاكاة محلية فقط", "Local simulation only")}
      </small>
    </section>
  );
}
export function phaseText(status: ReviewPhase["status"]) {
  return {
    waiting: t("بانتظار السابقة", "Waiting"),
    working: t("قيد التنفيذ", "In progress"),
    ready: t("جاهزة للتسليم", "Ready to share"),
    pending: t("بانتظار المراجعة", "In review"),
    changes: t("تعديل مطلوب", "Changes requested"),
    approved: t("معتمدة", "Approved"),
  }[status];
}
export function activePhase(rows: ReviewPhase[]) {
  return rows.find((a) => a.status !== "approved") ?? rows[rows.length - 1];
}
export function reviewPath(guest: boolean, number?: number) {
  return (
    (guest ? "/portal/" : "/projects/") +
    id +
    (number === undefined ? "" : "?review=" + (number + 1))
  );
}
export function PhaseBadge({ status }: { status: ReviewPhase["status"] }) {
  const Icon =
    status === "approved"
      ? CheckCircle2
      : status === "changes"
        ? MessageSquareText
        : status === "waiting"
          ? LockKeyhole
          : status === "ready"
            ? FileCheck2
            : Clock3;
  return (
    <span
      className={
        "badge " +
        {
          approved: "b3",
          pending: "b1",
          changes: "b4",
          working: "b0",
          waiting: "b0",
          ready: "b3",
        }[status]
      }
    >
      <Icon />
      {phaseText(status)}
    </span>
  );
}
export function ReviewStrip({
  phases,
  guest,
}: {
  phases: ReviewPhase[];
  guest: boolean;
}) {
  const current = activePhase(phases),
    finished = current.status === "approved";
  return (
    <section className="phaseStrip">
      <div className="between wrap">
        <h3>
          {t("اعتماد التسليمات", "Delivery approvals")}{" "}
          <bdi>
            {phases.filter((a) => a.status === "approved").length}/
            {phases.length}
          </bdi>
        </h3>
        {finished && (
          <strong className="line link">
            <ShieldCheck />
            {t("تم الاستلام", "Delivery approved")}
          </strong>
        )}
      </div>
      <div className="phaseLinks">
        {phases.map((a, i) => (
          <button
            key={i}
            className={a === current && !finished ? "currentStage" : ""}
            onClick={() => go(reviewPath(guest, i))}
          >
            <span className="ordinal">
              {a.status === "approved" ? <Check /> : i + 1}
            </span>
            <span className="grow">
              {l(a.title)}
              <small>{l(a.output)}</small>
            </span>
            <PhaseBadge status={a.status} />
            <PhaseArrow />
          </button>
        ))}
      </div>
      <button
        className="link"
        onClick={() => go(reviewPath(guest, current.number))}
      >
        <FileText />
        {finished
          ? t("سجل الاعتمادات", "Approval history")
          : guest
            ? t("مراجعة التسليم", "Review delivery")
            : t("إدارة التسليم", "Manage delivery")}
      </button>
    </section>
  );
}
export function stamp(at: number | null) {
  return at === null
    ? t("تسليم سابق دون تاريخ مسجل", "Earlier delivery · date unavailable")
    : new Date(at).toLocaleString(locale(), {
        timeZone: "Asia/Riyadh",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      });
}
export function WorkLink({ anchor = planningStart() }: { anchor?: string }) {
  return (
    <button className="primary" onClick={() => go("/workload?date=" + anchor)}>
      <UsersRound />
      {t("عبء الفريق", "Workload")}
    </button>
  );
}
export const hr = (n: number) => n + t(" س", "h");
export function elapsedText(ms: number) {
  const sec = Math.floor(Math.abs(ms) / 1000);
  return [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
export function Watch({ r }: { r?: Running }) {
  const [, set] = state(0);
  useEffect(() => {
    if (!r?.started) return;
    const id = setInterval(() => set((n) => n + 1), 500);
    return () => clearInterval(id);
  }, [r?.started]);
  return <bdi dir="ltr">{elapsedText(r ? tick(r) : 0)}</bdi>;
}
export function TimeLink({ taskKey }: { taskKey?: string }) {
  const timer = s.time?.timers.find(
    (r) => r.key === taskKey && (!actor || r.owner === actor),
  );
  if (
    taskKey &&
    actor &&
    !jobs(s).some((j) => j.key === taskKey && j.task.owner === actor) &&
    !s.time?.entries.some((e) => e.key === taskKey && e.owner === actor)
  )
    return null;
  return (
    <button
      type="button"
      className="link timeLink"
      onClick={() => go("/time" + (taskKey ? "?task=" + taskKey : ""))}
    >
      <Timer />
      {timer ? (
        <Watch r={timer} />
      ) : taskKey ? (
        t("سجل الوقت", "Track time")
      ) : (
        t("مراجعة الأسبوع", "Weekly time")
      )}
    </button>
  );
}
export type ChangeRecord = ReturnType<typeof publicRequests>[number];
export function scopeLabel(r?: ChangeRecord) {
  return !r
    ? t("طلب تغيير", "Request change")
    : r.decision
      ? r.decision.accepted
        ? t("ملحق معتمد", "Amendment approved")
        : t("مرفوض", "Declined")
      : r.versions.length
        ? t("بانتظار قرار العميل", "Awaiting client")
        : t("بانتظار الاقتراح", "Awaiting proposal");
}
export function ScopeLink({ d, guest }: { d: Deal; guest: boolean }) {
  if (d.delivery || d.archived) return null;
  const r = publicRequests(d).at(-1);
  return (
    <button
      className="scopeLink"
      onClick={() =>
        go((guest ? "/portal/" : "/projects/") + d.id + "?scope=latest")
      }
    >
      <GitCompareArrows />
      <strong>{t("تغيير النطاق", "Scope changes")}</strong>
      <span>
        {d.amendments?.length ? <bdi>{money(basis(d).cost)} · </bdi> : null}
        {scopeLabel(r)}
        {r?.versions.length ? " · V" + r.versions.length : ""}
      </span>
      {en ? <ChevronRight /> : <ChevronLeft />}
    </button>
  );
}
type DeliveryVersion = ReviewPhase["versions"][number];
export function DeliveryTools({
  d,
  version,
}: {
  d: Deal;
  version: DeliveryVersion;
}) {
  const note = d.reviews?.find((r) => r.key === version.key)?.followUp ?? "";
  const [draft, write] = state<{ base: string; text: string } | null>(null);
  const [failed, fail] = state(false);
  if (version.at === null) return null;
  const title = t("متابعة داخلية", "Internal follow-up");
  return (
    <div className="actions deliveryTools">
      <button
        className="outline"
        onClick={() => {
          fail(false);
          write({ base: note, text: note });
        }}
      >
        <MessageSquareText />
        {title} · V{version.version}
        {note && " •"}
      </button>
      {!actor && !d.delivery && version.decision?.kind === "changes" && (
        <button
          className="outline"
          onClick={() => go(feedbackUrl(d, version.key))}
        >
          {t("تصنيف التعديل", "Classify change")}
        </button>
      )}
      {draft && (
        <Dialog
          title={title + " · V" + version.version}
          close={() => write(null)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await change(
                  (data) =>
                    annotate(
                      find(data, d.id),
                      version.key,
                      draft.base,
                      draft.text,
                    ),
                  undefined,
                  true,
                )
              )
                write(null);
              else fail(true);
            }}
          >
            <label>
              {t(
                "على هذا الجهاز فقط، لا تظهر للعميل",
                "On this device only, hidden from client",
              )}
              <textarea
                autoFocus
                maxLength={800}
                value={draft.text}
                onChange={(e) => write({ ...draft, text: e.target.value })}
              />
            </label>
            {failed && (
              <p role="alert">
                {t(
                  "تعذر الحفظ. أغلق النافذة وراجع آخر متابعة.",
                  "Save failed. Reopen to review the latest note.",
                )}
              </p>
            )}
            <button
              className="primary"
              disabled={draft.text.trim() === draft.base}
            >
              {t("حفظ", "Save")}
            </button>
          </form>
        </Dialog>
      )}
    </div>
  );
}
export function feedbackUrl(d: Deal, key: string) {
  const p = new URLSearchParams({ key });
  const prev = new URLSearchParams(location.search);
  if (path === "deliveries") p.set("from", "/deliveries?" + prev);
  else if (prev.get("from")?.startsWith("/deliveries?"))
    p.set("from", prev.get("from")!);
  return "/changes/" + d.id + "?" + p;
}

try {
  en = localStorage.getItem("fd-l") === "en";
} catch {}

export function useWorkspace() {
  const [, tick] = state(0),
    [message, setMessage] = state({ text: "", error: false }),
    [failed, fail] = state(false),
    [reset, ask] = state(false);
  refresh = () => tick((n) => n + 1);
  const msg = message.text;
  notify = (text, error = false) => setMessage({ text, error });
  load = async () => {
    try {
      s = await transact();
      fail(false);
      refresh();
    } catch {
      fail(true);
    }
  };
  useEffect(() => {
    listen(load);
    window.onpopstate = () => {
      notify("");
      refresh();
    };
    load();
    const timer = setInterval(() => refresh(), 60000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (msg) {
      const h = setTimeout(
        () => setMessage({ text: "", error: false }),
        message.error ? 6000 : 3000,
      );
      return () => clearTimeout(h);
    }
  }, [message]);
  document.documentElement.dir = en ? "ltr" : "rtl";
  document.documentElement.lang = en ? "en" : "ar";
  const parts = location.pathname.split("/");
  path = parts[1] || "today";
  id = Number(parts[2]) || 0;
  const d = s?.deals.find((a) => a.id === id);
  const guest = path === "portal" || path === "handoff";
  useLayoutEffect(
    () => syncCloud(!!s && !failed && !guest && actor === 0),
    [location.pathname, location.search, guest, actor, !!s, failed, en],
  );
  async function resetSample() {
    s = await transact(undefined, true);
    fail(false);
    ask(false);
    go("/today");
  }
  return { message, msg, failed, load, reset, ask, resetSample, guest, d };
}

export function Filter({
  query,
  set,
  owner,
  assign,
}: {
  query: string;
  set: (a: string) => void;
  owner: number;
  assign: (a: number) => void;
}) {
  return (
    <div className="filters">
      <label className="line">
        <Search />
        <input
          aria-label={t("بحث", "Search")}
          placeholder={t("بحث…", "Search…")}
          value={query}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <select
        aria-label={t("المسؤول", "Owner")}
        value={owner}
        onChange={(e) => assign(+e.target.value)}
      >
        <option value={-1}>{t("كل المسؤولين", "All owners")}</option>
        <Options items={people} />
      </select>
    </div>
  );
}
