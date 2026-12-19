import {
  handoff,
  annotate,
  overview,
  publishVersion,
  reviewVersion,
  frozen,
  type ReviewPhase,
} from "./reviews.ts";
import {
  History,
  MessageSquareText,
  GitCompareArrows,
  ShieldCheck,
  FileCheck2,
  ChevronLeft as PhaseArrow,
} from "lucide-react";
import {
  aging,
  isCurrentContract,
  parseBand,
  type AgingFilter,
} from "./aging.ts";
import { balance, accountAction, validRef, parseMoney } from "./domain.ts";
import { services, kits, insert, milestones } from "./catalog.ts";
import {
  Wallet,
  Layers,
  Receipt,
  Monitor,
  PenTool,
  Smartphone,
  Undo2,
} from "lucide-react";
import { transition } from "./domain.ts";
import {
  calendarFile,
  slots,
  reschedule,
  conflict,
  period,
  month,
  plus,
  type Slot,
} from "./schedule.ts";
import {
  CalendarRange,
  Menu,
  Download,
  LockKeyhole,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
} from "lucide-react";
import React, { useState as state, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  CalendarDays,
  Users,
  Columns3,
  FolderKanban,
  ChartNoAxesCombined,
  UsersRound,
  Plus,
  ArrowLeft,
  ArrowRight,
  FileText,
  Clock3,
  CheckCircle2,
  CircleAlert,
  ChevronDown,
  X,
  PenLine,
  Printer,
  Send,
  Trash2,
  Bell,
  Search,
  Globe2,
  ExternalLink,
  BriefcaseBusiness,
  CalendarClock,
  Activity,
  Check,
  RotateCcw,
  Building2,
} from "lucide-react";
import {
  clients,
  contacts,
  people,
  day,
  age,
  latest,
  expired,
  progress,
  make,
  save,
  decide,
  log,
  updateTask,
  subtotal,
  total,
  fresh,
  portal,
  type Data,
  type Deal,
  type Quote,
  type Label,
  type Task,
} from "./domain.ts";
import { quoteComparison, type QuoteComparison } from "./quoteDiff.ts";
import { planningStart } from "./domain.ts";
import {
  cell,
  jobs,
  stamp as planStamp,
  commit,
  revert,
  obstacle,
  suggest,
  when,
  workDates,
  startsOn,
  portionHours,
  type Change,
  reviewDay,
  previewShift,
  suggestShift,
  shiftBounds,
  type Shift,
  type Restore,
  type Place,
  type Job,
} from "./workload.ts";
import {
  timeReview,
  nextDifference,
  track,
  available,
  snapshot,
  tick,
  type Entry,
  type Running,
  type Action,
} from "./time.ts";
import { Play, Pause, Timer, Square } from "lucide-react";
import {
  requestScope,
  classifyFeedback,
  storeDraft,
  statement,
  propose,
  decideScope,
  publicRequests,
  basis,
  increase,
  revision,
  type Offer,
} from "./scope.ts";
import {
  alternative,
  impact,
  matches,
  initialSlots,
  distribute,
  splitWindow,
} from "./impact.ts";
import { useLayoutEffect } from "react";
import { syncCloud } from "./workspaceCloud.ts";
import { listen, transact } from "./store";
import "@fontsource-variable/noto-sans-arabic";
import "./style.css";
let en = false,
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
function setRole(i: number) {
  actor = i;
  try {
    sessionStorage.setItem("fd-role", String(i));
  } catch {}
}
const t = (a: string, b: string) => (en ? b : a);
const l = (a: Label) => (typeof a === "string" ? a : a[+en]);
const locale = () => t("ar-SA-u-ca-gregory-nu-latn", "en-GB");
const date = (v: string, long = false) =>
  new Date(v + "T12:00Z").toLocaleDateString(locale(), {
    day: "numeric",
    month: long ? "long" : "short",
    ...(long ? { weekday: "long", year: "numeric" } : {}),
  });
const money = (n: number) =>
  new Intl.NumberFormat(locale(), {
    style: "currency",
    currency: "SAR",
    minimumFractionDigits: n % 100 ? 2 : 0,
  }).format(n / 100);
function go(url: string) {
  notify("");
  history.pushState({}, "", url);
  window.scrollTo(0, 0);
  refresh();
}
function find(data: Data, key: number) {
  const d = data.deals.find((x) => x.id === key);
  if (!d) throw Error();
  return d;
}
async function change(fn: (data: Data) => void, next?: string, inlineFeedback = false) {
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
const edit = (d: Deal, fn: (x: Deal, data: Data) => void, next?: string) =>
  change((data) => fn(find(data, d.id), data), next);
const stages = () => [
  t("جديدة", "New"),
  t("تأهيل", "Qualified"),
  t("عرض سعر", "Quoted"),
  t("فوز", "Won"),
  t("خسارة", "Lost"),
];
const statuses = () => [
  t("لم تبدأ", "To do"),
  t("قيد التنفيذ", "In progress"),
  t("مكتملة", "Completed"),
];
const qstate = (q: Quote) =>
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
function Avatar({ i }: { i: number }) {
  return <span className={"avatar a" + i}>{l(people[i])[0]}</span>;
}
function Mark({ i }: { i: number }) {
  const Icon = [Activity, Building2, Columns3, BriefcaseBusiness][i];
  return (
    <span className={"mark a" + i}>
      <Icon size={21} />
    </span>
  );
}
function Empty() {
  return (
    <p className="empty">{t("لا توجد سجلات هنا", "No matching records")}</p>
  );
}
function Dialog({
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
function Options({ items }: { items: Label[] }) {
  return items.map((p, i) => (
    <option key={i} value={i}>
      {l(p)}
    </option>
  ));
}
function Events({ events }: { events: Data["events"] }) {
  return (
    <div className="events">
      {!events.length && <Empty />}
      {events.map((e, i) => (
        <button key={i} data-report={"event-" + e.id + "-" + e.time + "-" + i} onClick={() => go("/pipeline/" + e.id)}>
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
function Header() {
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
function DealForm({ d, close }: { d?: Deal; close: () => void }) {
  const [x, set] = state(d || make(0, "", 0));
  return (
    <Dialog
      title={
        d
          ? t("تعديل الفرصة", "Edit opportunity")
          : t("فرصة جديدة", "New opportunity")
      }
      close={close}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!String(x.name).trim() || (x.stage === 4 && !x.reason.trim()))
            return;
          if (
            await change(
              (data) => {
                const a = d
                  ? find(data, d.id)
                  : make(
                      Math.max(0, ...data.deals.map((a) => a.id)) + 1,
                      x.name,
                      x.client,
                    );
                if (d && JSON.stringify(a) !== JSON.stringify(d)) throw Error();
                if (!d) data.deals.unshift(a);
                const previous = a.stage;
                transition(a, x.stage);
                Object.assign(a, {
                  name: x.name,
                  client: x.client,
                  date: x.date,
                  owner: x.owner,

                  reason: x.reason,
                  value: x.value,
                });
                const names = [
                  ["جديدة", "New"],
                  ["تأهيل", "Qualified"],
                  ["عرض سعر", "Quoted"],
                  ["فوز", "Won"],
                  ["خسارة", "Lost"],
                ];
                log(
                  data,
                  a.id,
                  previous !== x.stage
                    ? [
                        "انتقلت الفرصة إلى " + names[x.stage][0],
                        "Moved to " + names[x.stage][1],
                      ]
                    : d
                      ? ["حُدّثت الفرصة", "Opportunity saved"]
                      : ["أضيفت فرصة جديدة", "Opportunity added"],
                );
              },
              d ? undefined : "/pipeline",
            )
          )
            close();
        }}
      >
        <label>
          {t("اسم الفرصة", "Opportunity")}
          <input
            required
            value={l(x.name)}
            onChange={(e) => set({ ...x, name: e.target.value })}
          />
        </label>
        <label>
          {t("الشركة", "Company")}
          <select
            disabled={!!latest(x)}
            value={x.client}
            onChange={(e) => set({ ...x, client: +e.target.value })}
          >
            <Options items={clients} />
          </select>
        </label>
        <label>
          {t("القيمة (ر.س.)", "Value (SAR)")}
          <input
            required
            disabled={!!latest(x)}
            type="number"
            min="0"
            max="100000000"
            step=".01"
            defaultValue={x.value / 100}
            onChange={(e) =>
              set({ ...x, value: Math.round(+e.target.value * 100) })
            }
          />
        </label>
        <label>
          {t("الموعد", "Date")}
          <input
            required
            type="date"
            value={x.date}
            onChange={(e) => set({ ...x, date: e.target.value })}
          />
        </label>
        <label>
          {t("المسؤول", "Owner")}
          <select
            value={x.owner}
            onChange={(e) => set({ ...x, owner: +e.target.value })}
          >
            <Options items={people} />
          </select>
        </label>
        <label>
          {t("المرحلة", "Stage")}
          <select
            value={x.stage}
            onChange={(e) => set({ ...x, stage: +e.target.value })}
          >
            {stages().map((a, i) => (
              <option
                key={i}
                value={i}
                disabled={i === 3 || (latest(x) ? i < 2 : i === 2)}
              >
                {a}
              </option>
            ))}
          </select>
        </label>
        {x.stage === 4 && (
          <label>
            {t("سبب الخسارة", "Loss reason")}
            <input
              required
              value={x.reason}
              onChange={(e) => set({ ...x, reason: e.target.value })}
            />
          </label>
        )}
        <button className="primary">
          {t("حفظ الفرصة", "Save opportunity")}
        </button>
      </form>
    </Dialog>
  );
}
function Detail({
  d,
  close,
  open,
}: {
  d: Deal;
  close: () => void;
  open: () => void;
}) {
  const q = latest(d),
    Arrow = en ? ArrowRight : ArrowLeft;
  return (
    <aside className="box detail">
      <div className="between">
        <strong>{t("تفاصيل الفرصة", "Opportunity details")}</strong>
        <button type="button" aria-label={t("إغلاق", "Close")} onClick={close}>
          <X />
        </button>
      </div>
      <div className="pad">
        <div className="line">
          <Mark i={d.client} />
          <div>
            <h2>{l(d.name)}</h2>
            <small>{l(clients[d.client])}</small>
          </div>
        </div>
        <dl>
          {[
            [t("المرحلة", "Stage"), <Badge d={d} />],
            [t("القيمة", "Value"), <bdi>{money(d.value)}</bdi>],
            [
              t("المسؤول", "Owner"),
              <span className="line">
                <Avatar i={d.owner} />
                {l(people[d.owner])}
              </span>,
            ],
            [t("الموعد", "Due"), date(d.date, true)],
          ].map(([a, b]) => (
            <div key={String(a)}>
              <dt>{a}</dt>
              <dd>{b}</dd>
            </div>
          ))}
        </dl>
        {d.stage === 4 && <p>{d.reason}</p>}
        <div className="actions">
          {d.stage !== 4 && (!actor || d.stage === 3) && (
            <button
              className="primary"
              onClick={() =>
                go((d.stage === 3 ? "/projects/" : "/quotes/") + d.id)
              }
            >
              <FileText />
              {d.stage === 3
                ? t("فتح المشروع", "Open project")
                : q
                  ? t("فتح عرض السعر", "Open quote")
                  : t("إنشاء عرض سعر", "Create quote")}
              <Arrow />
            </button>
          )}
          {!actor && d.stage !== 3 && (
            <button
              className="outline"
              aria-label={t("تعديل الفرصة", "Edit opportunity")}
              onClick={open}
            >
              <PenLine />
            </button>
          )}
        </div>
        {q && d.stage !== 4 && !actor && (
          <>
            <p>{qstate(q)}</p>
            {q.state !== "draft" && <PortalButton d={d} />}
          </>
        )}
        {!actor && d.stage === 4 && (
          <button
            onClick={() =>
              edit(d, (x, data) => {
                if (x.stage !== 4 && latest(x)) throw Error();
                x.archived = !x.archived;
                log(data, x.id, ["تغيرت الأرشفة", "Archive updated"]);
              })
            }
          >
            {d.archived ? t("استعادة", "Restore") : t("أرشفة", "Archive")}
          </button>
        )}
      </div>
      <div className="pad top">
        <StageLog d={d} />
        <strong>{t("نشاط الفرصة", "Opportunity history")}</strong>
        <Events events={s.events.filter((e) => e.id === d.id).slice(0, 3)} />
      </div>
    </aside>
  );
}
function Badge({ d }: { d: Deal }) {
  return (
    <span className={"badge b" + d.stage}>
      <i />
      {stages()[d.stage]}
    </span>
  );
}
function Filter({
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
function Desk() {
  const today = path === "today",
    projects = path === "projects";
  const [selected, pick] = state(id || (!projects ? s.deals[0].id : 0)),
    [stage, filter] = state(
      Number(new URLSearchParams(location.search).get("stage") ?? -1),
    ),
    [tab, choose] = state(0),
    [modal, show] = state(""),
    [query, set] = state(""),
    [owner, assign] = state(-1);
  const all = s.deals.filter((d) => !d.archived),
    active = all.filter((d) => d.stage !== 4 && d.stage !== 3);
  const late = all.filter((d) =>
    d.tasks.some((a) => a.status !== 2 && a.due < day()),
  );
  const due = active.filter((d) => d.date === day()),
    waiting = active.filter(
      (d) => latest(d)?.state === "sent" && !expired(latest(d)!),
    );
  const groups = [
    [...new Set([...due, ...late, ...waiting])],
    due,
    late,
    waiting,
  ];
  const rows = (
    today
      ? groups[tab]
      : projects
        ? all.filter((d) => d.stage === 3)
        : stage === 5
          ? s.deals.filter((d) => d.archived)
          : all
  ).filter(
    (d) =>
      (stage < 0 || stage === 5 || stage === d.stage) &&
      (owner < 0 || owner === d.owner) &&
      (l(d.name) + l(clients[d.client]))
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const chosen = projects ? undefined : rows.find((d) => d.id === selected);
  const [mobile, expand] = state(!!id);
  const previous = useRef<HTMLButtonElement | null>(null);
  function focusRow() {
    const el = previous.current ?? document.querySelector<HTMLButtonElement>(".record.selected");
    requestAnimationFrame(() => {
      if (!el?.isConnected) return;
      el.focus({ preventScroll: true });
      el.scrollIntoView({ block: "nearest" });
    });
  }
  const title = projects
    ? t("المشاريع", "Projects")
    : today
      ? t("عمل اليوم", "Today’s work")
      : t("مسار الفرص", "Pipeline");
  function select(n: number) {
    filter(n);
    choose(0);
    pick(0);
  }
  return (
    <>
      <div className="heading">
        <div>
          <small className="line">
            <CalendarDays />
            {date(day(), true)}
          </small>
          <h1>{title}</h1>
        </div>
        {projects && <button className="primary" onClick={() => go("/deliveries")}><Layers />{t("التسليمات","Deliveries")}</button>}
        {!projects && !actor && (
          <button className="primary" onClick={() => show("new")}>
            <Plus />
            {t("فرصة جديدة", "New opportunity")}
          </button>
        )}
      </div>
      {!projects && (
        <>
          {today && <NextTask />}
          <div className="stages">
            {stages().map((name, i) => (
              <button
                className={"b" + i + (i === stage ? " active" : "")}
                key={i}
                onClick={() => {
                  if (today) go("/pipeline?stage=" + i);
                  else select(stage === i ? -1 : i);
                }}
              >
                <i />
                {name}
                <b>{all.filter((d) => d.stage === i).length}</b>
              </button>
            ))}
          </div>
          <select
            className="stageSelect"
            aria-label={t("المرحلة", "Stage")}
            value={stage}
            onChange={(e) =>
              today
                ? go("/pipeline?stage=" + e.target.value)
                : select(+e.target.value)
            }
          >
            <option value="-1">{t("جميع المراحل", "All stages")}</option>
            {stages().map((n, i) => (
              <option key={i} value={i}>
                {n} ({all.filter((d) => d.stage === i).length})
              </option>
            ))}
          </select>
        </>
      )}
      {!today && (
        <div className="between wrap">
          <Filter {...{ query, set, owner, assign }} />
          {!projects && (
            <button onClick={() => select(stage === 5 ? -1 : 5)}>
              {stage === 5
                ? t("كل الفرص", "All deals")
                : t("الأرشيف", "Archive")}
            </button>
          )}
        </div>
      )}
      <div
        className={
          "desk " +
          (chosen ? "" : "single") +
          (mobile && chosen ? " expanded" : "")
        }
      >
        <div>
          <section className="box">
            {today ? (
              <div className="tabs">
                {[
                  t("الكل", "All"),
                  t("مواعيد اليوم", "Due today"),
                  t("متأخرة", "Overdue"),
                  t("بانتظار الاعتماد", "Pending"),
                ].map((a, i) => (
                  <button
                    key={i}
                    className={tab === i ? "active" : ""}
                    onClick={() => {
                      choose(i);
                      pick(0);
                    }}
                  >
                    {a} <b>{groups[i].length}</b>
                  </button>
                ))}
              </div>
            ) : null}
            <div className="row labels">
              <span>{t("الفرصة والعميل", "Deal and client")}</span>
              <span>
                {projects
                  ? t("التقدم", "Progress")
                  : today
                    ? t("الإجراء", "Action")
                    : t("المرحلة", "Stage")}
              </span>
              <span>{t("القيمة", "Amount")}</span>
              <span>{t("المسؤول", "Owner")}</span>
            </div>
            {rows.map((d) => (
              <button
                key={d.id}
                className={"row record " + (chosen === d ? "selected" : "")}
                onClick={(e) => {
                  if (projects) go("/projects/" + d.id);
                  else {
                    previous.current = e.currentTarget;
                    pick(d.id);
                    expand(true);
                    requestAnimationFrame(() => {
                      document
                        .querySelector<HTMLButtonElement>(
                          ".detail .primary,.detail button",
                        )
                        ?.focus({ preventScroll: true });
                      if (matchMedia("(max-width:1000px)").matches)
                        window.scrollTo(0, 0);
                    });
                  }
                }}
              >
                <span className="line">
                  <Mark i={d.client} />
                  <span>
                    {l(d.name)}
                    <small>{l(clients[d.client])}</small>
                  </span>
                </span>
                {projects ? (
                  <span>
                    {d.tasks.length ? (
                      <span>
                        {progress(d.tasks)}%
                        <small>
                          {phaseText(activePhase(overview(d)).status)}
                        </small>
                      </span>
                    ) : (
                      t("لم تبدأ الخطة", "No plan yet")
                    )}
                  </span>
                ) : today ? (
                  late.includes(d) ? (
                    <span className="red">
                      <CircleAlert />
                      {t("مهمة متأخرة", "Overdue task")}
                    </span>
                  ) : waiting.includes(d) ? (
                    <span className="blue">
                      <Clock3 />
                      {t("انتظار الاعتماد", "Pending")}
                    </span>
                  ) : (
                    <span>
                      <CalendarClock />
                      {t("متابعة اليوم", "Follow up")}
                    </span>
                  )
                ) : (
                  <Badge d={d} />
                )}
                <bdi>{money(d.value)}</bdi>
                <span>
                  <Avatar i={d.owner} />
                  {l(people[d.owner]).split(" ")[0]}
                </span>
              </button>
            ))}
            {!rows.length && <Empty />}
          </section>
          {today && (
            <>
              <FollowUp />
              <section className="box pad recent">
                <div className="between">
                  <strong className="line">
                    <Activity />
                    {t("آخر النشاطات", "Recent activity")}
                  </strong>
                  <button className="link" onClick={() => go("/reports")}>
                    {t("عرض الكل", "View all")}
                    {en ? <ArrowRight /> : <ArrowLeft />}
                  </button>
                </div>
                <Events events={s.events.slice(0, 3)} />
              </section>
            </>
          )}
        </div>
        {chosen && (
          <Detail
            key={chosen.id}
            d={chosen}
            open={() => show("edit")}
            close={() => {
              pick(0);
              expand(false);
              focusRow();
            }}
          />
        )}
      </div>
      {modal && (
        <DealForm
          d={modal === "edit" ? chosen : undefined}
          close={() => show("")}
        />
      )}
    </>
  );
}

function PortalButton({ d }: { d: Deal }) {
  return (
    <button className="outline" onClick={() => go("/portal/" + d.id)}>
      <ExternalLink />
      {t("فتح بوابة العميل", "Open client portal")}
    </button>
  );
}
function Back({ url = "/today", text = t("عمل اليوم", "Today") }) {
  return (
    <button className="link back" onClick={() => go(url)}>
      {en ? <ArrowLeft /> : <ArrowRight />}
      {text}
    </button>
  );
}
function Print() {
  return (
    <button className="outline" onClick={() => window.print()}>
      <Printer />
      {t("طباعة / PDF", "Print / PDF")}
    </button>
  );
}
function Sheet({ name, client, q }: { name: Label; client: number; q: Quote }) {
  return (
    <article className="sheet box pad" tabIndex={-1}>
      <div className="between wrap">
        <strong dir="ltr">
          <img className="paperMark" src="/brand/mark.svg" alt="" /> FlowDesk /
          Q-{id} · V{q.v}
        </strong>
        <span className="badge b1">{qstate(q)}</span>
      </div>
      <h1>{l(name)}</h1>
      <p>
        {l(clients[client])} · {l(contacts[client])}
      </p>
      <small>
        {t("عرض سعر تجريبي صالح حتى ", "Demo quote valid until ")}
        {date(q.until, true)}
      </small>
      <table>
        <thead>
          <tr>
            {[
              t("البند", "Item"),
              t("الكمية", "Qty"),
              t("السعر", "Rate"),
              t("المجموع", "Amount"),
            ].map((n) => (
              <th key={n}>{n}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {q.lines.map((a, i) => (
            <tr key={i}>
              <td>{l(a.title)}</td>
              <td>{a.qty / 100}</td>
              <td>{money(a.price)}</td>
              <td>{money(subtotal(a))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="between">
        <span>{t("الخصم", "Discount")}</span>
        <b>{q.off}%</b>
      </div>
      <h2 className="between">
        <span>{t("الإجمالي", "Total")}</span>
        <bdi>{money(total(q))}</bdi>
      </h2>
      <ScopePreview q={q} />
      <p>
        <bdi dir="auto">{q.note}</bdi>
      </p>
      <strong>{t("الشروط", "Terms")}</strong>
      <p>
        <bdi dir="auto">{l(q.terms)}</bdi>
      </p>
    </article>
  );
}
function QuotePage({ d }: { d: Deal }) {
  const old = latest(d);
  const [live, toggleLive] = state(false);
  const [picking, picker] = state(false),
    [generation, bump] = state(0);
  const wanted = new URLSearchParams(location.search).get("kit"),
    solo = new URLSearchParams(location.search).get("service");
  const [base, snapshot] = state(old),
    [q, put] = state<Quote>(() =>
      old
        ? {
            ...old,
            v: old.v + Number(old.state !== "draft"),
            until: expired(old) ? day(14) : old.until,
            state: "draft",
            reply: "",
          }
        : wanted !== null && kits[+wanted]
          ? insert(fresh(), "kit", +wanted)
          : solo !== null && services[+solo]
            ? insert({ ...fresh(), off: 0, lines: [] }, "service", +solo)
            : fresh(),
    );
  const [view, preview] = state(old?.state !== "draft" && old ? old.v : 0);
  const lines = q.lines,
    shown = d.quotes.find((a) => a.v === view);
  const update = (i: number, w: Partial<Quote["lines"][number]>) =>
    put({ ...q, lines: lines.map((a, k) => (k === i ? { ...a, ...w } : a)) });
  const commit = async (send: boolean) => {
    if (
      await edit(d, (x, data) => {
        if (JSON.stringify(latest(x)) !== JSON.stringify(base)) throw Error();
        save(data, x, shown ?? q, send);
      })
    ) {
      toggleLive(false);
      snapshot(latest(find(s, d.id)));
      preview((shown ?? q).v);
    }
  };
  let amount = "—";
  try {
    amount = money(total(q));
  } catch {}
  return (
    <div className={shown ? "narrow" : "composer"}>
      <Back url={"/pipeline/" + id} text={t("الفرصة", "Opportunity")} />
      <div className="between wrap">
        <h1>
          {t("عرض سعر", "Quote")} <bdi>Q-{id}</bdi>
        </h1>
        {old && (
          <select
            aria-label={t("الإصدارات", "Versions")}
            value={view}
            onChange={(e) => preview(+e.target.value)}
          >
            {!view && <option value={0}>{t("تحرير", "Editing")}</option>}
            {d.quotes.map((a) => (
              <option key={a.v} value={a.v}>
                V{a.v} · {qstate(a)}
              </option>
            ))}
          </select>
        )}
      </div>
      {old?.reply && (
        <p className="notice">
          {t("تعليق العميل", "Client feedback")} · {old.reply}
        </p>
      )}
      {shown ? (
        <>
          {shown !== old && (
            <p className="notice">
              {t(
                "إصدار سابق غير متاح للاعتماد",
                "Superseded version · approval unavailable",
              )}
            </p>
          )}
          <QuoteChanges key={shown.v} diff={quoteComparison(d, shown.v)} />
          <Sheet name={d.name} client={d.client} q={shown} />
          <div className="actions sticky">
            <Print />
            {shown === old && (
              <>
                {old.state !== "accepted" && (
                  <button
                    className="outline"
                    onClick={() => {
                      snapshot(old);
                      put({
                        ...old,
                        state: "draft",
                        reply: "",
                        until: expired(old) ? day(14) : old.until,
                        v: old.v + Number(old.state !== "draft"),
                      });
                      preview(0);
                    }}
                  >
                    <PenLine />
                    {old.state === "draft"
                      ? t("تعديل", "Edit")
                      : t("إصدار جديد", "New version")}
                  </button>
                )}
                {old.state === "draft" ? (
                  <button className="primary" onClick={() => commit(true)}>
                    <Send />
                    {t("إرسال للبوابة", "Send to portal")}
                  </button>
                ) : (
                  <PortalButton d={d} />
                )}
              </>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="tabs quoteSwitch">
            <button
              className={!live ? "active" : ""}
              onClick={() => toggleLive(false)}
            >
              {t("تحرير البنود", "Edit items")}
            </button>
            <button
              className={live ? "active" : ""}
              onClick={() => toggleLive(true)}
            >
              {t("معاينة حية", "Live preview")}
            </button>
          </div>
          <div className={"splitQuote " + (live ? "previewing" : "")}>
            <form
              className="box pad"
              onSubmit={(e) => {
                e.preventDefault();
                commit(
                  (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
                    "value",
                  ) === "send",
                );
              }}
            >
              <h2>
                {l(d.name)} · {l(clients[d.client])}
              </h2>
              <div className="between wrap insert">
                <button
                  type="button"
                  className="outline link"
                  onClick={() => picker(true)}
                >
                  <Layers />
                  {t("اختيار من الكتالوج", "Choose from catalog")}
                </button>
                {q.bundle && <strong>{l(q.bundle)}</strong>}
              </div>
              {picking && (
                <CatalogPicker
                  q={q}
                  close={() => picker(false)}
                  apply={(next) => {
                    put(next);
                    bump(generation + 1);
                    picker(false);
                  }}
                />
              )}
              {lines.map((a, i) => (
                <div
                  className="item"
                  key={generation + "-" + lines.length + "-" + i}
                >
                  <label>
                    {t("البند", "Item")} {i + 1}
                    <input
                      required
                      maxLength={160}
                      value={l(a.title)}
                      onChange={(e) => update(i, { title: e.target.value })}
                    />
                  </label>
                  <label>
                    {t("الكمية", "Quantity")}
                    <input
                      required
                      type="number"
                      min=".01"
                      step=".01"
                      max="1000"
                      defaultValue={a.qty / 100}
                      key={a.qty === -1 ? "invalid" : "qty"}
                      onChange={(e) =>
                        update(i, { qty: Math.round(+e.target.value * 100) })
                      }
                    />
                  </label>
                  <label>
                    {t("السعر (ر.س.)", "Rate (SAR)")}
                    <input
                      required
                      type="number"
                      min="0"
                      max="1000000"
                      step=".01"
                      defaultValue={a.price / 100}
                      onChange={(e) =>
                        update(i, { price: Math.round(+e.target.value * 100) })
                      }
                    />
                  </label>
                  <button
                    type="button"
                    aria-label={t("إزالة البند", "Remove item")}
                    disabled={lines.length === 1}
                    onClick={() =>
                      put({
                        ...q,
                        bundle: undefined,
                        lines: lines.filter((_, k) => k !== i),
                      })
                    }
                  >
                    <Trash2 />
                  </button>
                </div>
              ))}
              <button
                className="link"
                type="button"
                disabled={lines.length >= 50}
                onClick={() =>
                  put({
                    ...q,
                    lines: [...lines, { title: "", qty: 100, price: 0 }],
                  })
                }
              >
                <Plus />
                {t("إضافة بند", "Add item")}
              </button>
              <div className="columns">
                <label>
                  {t("الخصم %", "Discount %")}
                  <input
                    required
                    type="number"
                    min="0"
                    max="100"
                    value={q.off}
                    onChange={(e) => put({ ...q, off: +e.target.value })}
                  />
                </label>
                <label>
                  {t("صالح حتى", "Valid until")}
                  <input
                    required
                    type="date"
                    value={q.until}
                    onChange={(e) => put({ ...q, until: e.target.value })}
                  />
                </label>
              </div>
              <label>
                {t("ملاحظات للعميل", "Client notes")}
                <textarea
                  value={q.note}
                  onChange={(e) => put({ ...q, note: e.target.value })}
                />
              </label>
              <label>
                {t("الشروط", "Terms")}
                <textarea
                  value={l(q.terms)}
                  onChange={(e) => put({ ...q, terms: e.target.value })}
                />
              </label>
              <div className="between top wrap quoteActions">
                <h2>
                  {t("الإجمالي", "Total")} <bdi>{amount}</bdi>
                </h2>
                <div className="actions">
                  <button className="outline">
                    {t("حفظ ومعاينة", "Save & preview")}
                  </button>
                  <button
                    value="send"
                    className="primary"
                    disabled={expired(q)}
                  >
                    <Send />
                    {t("إرسال للبوابة", "Send to portal")}
                  </button>
                </div>
              </div>
            </form>
            <div className="proof">
              <strong className="line">
                <FileText />
                {t("معاينة العميل", "Client preview")}
              </strong>
              {amount !== "—" && q.until ? (
                <Sheet name={d.name} client={d.client} q={q} />
              ) : (
                <p>
                  {t(
                    "أكمل البنود والصلاحية لعرض المعاينة",
                    "Complete all lines and validity to preview",
                  )}
                </p>
              )}
              <button
                className="outline returnEdit"
                onClick={() => toggleLive(false)}
              >
                <PenLine />
                {t("متابعة التحرير", "Continue editing")}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
function Progress({ tasks }: { tasks: Pick<Task, "status">[] }) {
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
function Portal({ d }: { d: Deal }) {
  const v = portal(d),
    [comment, set] = state(""),
    [seen, review] = state(v?.q.v),
    [ask, show] = state<number>();
  if (!v)
    return (
      <>
        <Back />
        <Empty />
      </>
    );
  const { q, tasks } = v,
    won = q.state === "accepted";
  return (
    <div className="narrow">
      <Back
        url={won ? "/projects/" + id : "/quotes/" + id}
        text={t("العودة كمدير", "Return as manager")}
      />
      {won && (
        <section className="box pad">
          <div className="line link">
            <CheckCircle2 />
            {t("تم اعتماد العرض", "Quote approved")}
          </div>
          <h1>{l(v.name)}</h1>
          <Progress tasks={tasks} />
          <ReviewStrip phases={v.phases} guest />
          <ScopeLink d={d} guest />
          {v.balance && <Summary data={v.balance} />}
          <h3>{t("تفاصيل المهام", "Task details")}</h3>
          {tasks.map((a, i) => (
            <div className="task between wrap" key={i}>
              <span>{l(a.title)}</span>
              <small>{date(a.due)}</small>
              <span className={"badge b" + (a.status === 2 ? 3 : 0)}>
                {statuses()[a.status]}
              </span>
            </div>
          ))}
        </section>
      )}
      <QuoteChanges key={q.v} diff={v.comparison} />
      <Sheet {...v} />
      {q.reply && <p>{q.reply}</p>}
      {q.state === "sent" && seen !== q.v && !expired(q) && (
        <div className="notice between wrap" role="status">
          {t("تغيّر العرض في تبويب آخر.", "The quote changed in another tab.")}
          <button
            className="outline"
            onClick={() => {
              review(q.v);
              show(undefined);
              set("");
            }}
          >
            {t("مراجعة الإصدار الحالي", "Review current version")}
          </button>
        </div>
      )}
      {q.state === "sent" && seen === q.v && !expired(q) && (
        <div className="actions sticky">
          <Print />
          <button className="outline" onClick={() => show(q.v)}>
            {t("طلب تعديل", "Request changes")}
          </button>
          <button
            className="primary"
            onClick={() => edit(d, (x, data) => decide(data, x, q.v))}
          >
            <Check />
            {t("اعتماد العرض", "Approve quote")}
          </button>
        </div>
      )}
      {ask === q.v && q.state === "sent" && (
        <Dialog
          title={t("طلب تعديل", "Request changes")}
          close={() => show(undefined)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (await edit(d, (x, data) => decide(data, x, ask, comment)))
                show(undefined);
            }}
          >
            <label>
              {t("التعليق", "Comment")}
              <textarea
                required
                value={comment}
                onChange={(e) => set(e.target.value)}
              />
            </label>
            <button disabled={!comment.trim()} className="primary">
              {t("تأكيد الطلب", "Confirm request")}
            </button>
          </form>
        </Dialog>
      )}
    </div>
  );
}

function TaskEditor({
  d,
  index,
  close,
}: {
  d?: Deal;
  index: number;
  close: () => void;
}) {
  const [problem, setProblem] = state(false);
  const list = d ? d.tasks : s.template,
    [x, set] = state<Task>(
      list[index] || { title: "", owner: 0, status: 0, dep: -1, due: day(1) },
    );
  return (
    <Dialog close={close} title={t("تفاصيل المهمة", "Task details")}>
      {d && list[index] && <TimeLink taskKey={d.id + "-" + index} />}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await change((data) => {
              const a = d ? find(data, d.id) : null,
                ts = a ? a.tasks : data.template;
              if (
                (a && frozen(a, ts[index])) ||
                JSON.stringify(ts) !== JSON.stringify(list)
              )
                throw Error();
              if (index === ts.length) ts.push(x);
              updateTask(ts, index, x, !!a);
              if (a) log(data, a.id, ["حُدّثت خطة المهام", "Tasks updated"]);
            })
          )
            close();
          else setProblem(true);
        }}
      >
        {problem && (
          <p role="alert" className="red">
            {t(
              "تحقق من ترتيب المواعيد والتبعيات. لا يمكن إنشاء تبعية دائرية.",
              "Check date order and dependencies. Circular dependencies are not allowed.",
            )}
          </p>
        )}
        <label>
          {t("المهمة", "Task")}
          <input
            required
            value={l(x.title)}
            onChange={(e) => set({ ...x, title: e.target.value })}
          />
        </label>
        <label>
          {t("المسؤول", "Owner")}
          <select
            disabled={!!list[index]?.fixed || !!x.parts}
            value={x.owner}
            onChange={(e) => set({ ...x, owner: +e.target.value })}
          >
            <Options items={people} />
          </select>
        </label>
        {d && (
          <label>
            {t("الموعد", "Due date")}
            <input
              type="date"
              required
              disabled={!!list[index]?.fixed}
              value={x.due}
              onChange={(e) => set({ ...x, due: e.target.value })}
            />
          </label>
        )}
        <label>
          {t("ساعات العمل المقدرة", "Estimated hours")}
          <input
            type="number"
            min=".25"
            max="24"
            step=".25"
            placeholder={t("غير مقدّر", "Unestimated")}
            disabled={!!x.parts}
            value={x.hours ?? ""}
            onChange={(e) =>
              set({
                ...x,
                hours: e.target.value ? Number(e.target.value) : undefined,
              })
            }
          />
        </label>
        {d && (
          <label className="line">
            <input
              style={{ width: 20 }}
              type="checkbox"
              checked={!!x.fixed}
              onChange={(e) => set({ ...x, fixed: e.target.checked })}
            />
            {t("تثبيت المسؤول والموعد", "Pin owner and date")}
          </label>
        )}
        {x.parts && (
          <small>
            {x.parts.map((p) => date(p.date) + " · " + hr(p.hours)).join(" / ")}
          </small>
        )}
        {x.workDay && (
          <button
            type="button"
            className="link"
            onClick={() => go("/workload?date=" + x.workDay)}
          >
            {t("يوم العمل الداخلي", "Internal work date")} · {date(x.workDay)}
          </button>
        )}
        <label>
          {t("تبدأ بعد", "Depends on")}
          <select
            value={x.dep}
            onChange={(e) => set({ ...x, dep: +e.target.value })}
          >
            <option value="-1">{t("بلا تبعية", "None")}</option>
            {list.map((a, i) => (
              <option
                disabled={i === index || (!d && i > index)}
                value={i}
                key={i}
              >
                {l(a.title)}
              </option>
            ))}
          </select>
        </label>
        <button className="primary">{t("حفظ", "Save")}</button>
      </form>
    </Dialog>
  );
}
function Project({ d }: { d: Deal }) {
  const [view, set] = state(0),
    [owner, assign] = state(-1),
    [idx, pick] = state(-1),
    [msg, write] = state("");
  const move = (i: number, status: number) =>
    edit(d, (x, data) => {
      const a = x.tasks[i];
      if (
        status === 2 &&
        data.time?.timers.some((r) => r.key === d.id + "-" + i)
      )
        throw Error();
      if (
        frozen(x, a) ||
        (actor && a.owner !== actor) ||
        JSON.stringify(a) !== JSON.stringify(d.tasks[i])
      )
        throw Error();
      updateTask(x.tasks, i, { ...a, status });
      log(
        data,
        d.id,
        status === 2
          ? ["أُنجزت مهمة", "Task completed"]
          : ["تغيّرت حالة المهمة", "Task moved"],
      );
    });
  const rows = d.tasks
    .map((a, i) => ({ ...a, i }))
    .filter((a) => owner === -1 || owner === a.owner);
  function group(n = -1) {
    const ts = rows.filter((a) => n < 0 || a.status === n);
    if (view === 2) ts.sort((a, b) => a.due.localeCompare(b.due));
    return ts.length ? (
      ts.map(({ i, title, status, due, owner, dep }) => {
        const locked =
          frozen(d, d.tasks[i]) ||
          (!!actor && owner !== actor) ||
          (dep !== -1 && d.tasks[dep].status !== 2);
        return (
          <div
            key={i}
            className="task line wrap"
            draggable={view === 1 && !locked}
            onDragStart={(e) => e.dataTransfer.setData("text/plain", String(i))}
          >
            <div className="grow">
              <strong>{l(title)}</strong>
              <TimeLink taskKey={d.id + "-" + i} />
              <small className={due < day() && status !== 2 ? "red" : ""}>
                {date(due)} · {l(people[owner])}
              </small>
              {dep !== -1 && (
                <small>
                  {t("بعد", "After")} {l(d.tasks[dep].title)}
                </small>
              )}
            </div>
            <select
              aria-label={l(title)}
              disabled={locked}
              value={status}
              onChange={(e) => move(i, +e.target.value)}
            >
              <Options items={statuses()} />
            </select>
            {status !== 2 && (
              <button
                className="outline link"
                disabled={locked}
                onClick={() => move(i, 2)}
              >
                <Check />
                {t("إنهاء", "Finish")}
              </button>
            )}
            {!actor && !frozen(d, d.tasks[i]) && (
              <button aria-label={t("تعديل", "Edit")} onClick={() => pick(i)}>
                <PenLine />
              </button>
            )}
          </div>
        );
      })
    ) : (
      <Empty />
    );
  }
  return (
    <>
      <Back url="/projects" text={t("كل المشاريع", "All projects")} />
      <div className="between wrap">
        <h1>{l(d.name)}</h1>
        {!actor && (
          <div className="actions">
            <button className="link" onClick={() => go("/billing/" + id)}>
              <Wallet />
              {t("المستحقات", "Receivables")}
            </button>
            <button onClick={() => go("/quotes/" + id)}>
              <FileText />
              {t("العرض", "Quote")}
            </button>
            <PortalButton d={d} />
          </div>
        )}
      </div>
      <section className="box pad">
        <Progress tasks={d.tasks} />
        <ReviewStrip phases={overview(d)} guest={false} />
        <ScopeLink d={d} guest={false} />
        <div className="between wrap projectFilters">
          <button
            className="link projectCalendar"
            onClick={() => go("/calendar?project=" + d.id)}
          >
            <CalendarRange />
            {t("التقويم", "Calendar")}
          </button>
          <div className="tabs">
            {[
              t("جدول", "Table"),
              t("لوحة", "Board"),
              t("حسب الموعد", "Schedule"),
            ].map((a, i) => (
              <button
                key={i}
                className={view === i ? "active" : ""}
                onClick={() => set(i)}
              >
                {a}
              </button>
            ))}
          </div>
          <select
            aria-label={t("تصفية المسؤول", "Owner filter")}
            value={owner}
            onChange={(e) => assign(+e.target.value)}
          >
            <option value="-1">{t("كل الفريق", "All members")}</option>
            <Options items={people} />
          </select>
          {!actor && !frozen(d) && (
            <button className="link" onClick={() => pick(d.tasks.length)}>
              <Plus />
              {t("مهمة", "Task")}
            </button>
          )}
        </div>
        {view === 1 ? (
          <div className="board">
            {statuses().map((a, i) => (
              <div
                key={i}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const k = e.dataTransfer.getData("text/plain");
                  if (k) move(+k, i);
                }}
              >
                <strong>{a}</strong>
                {group(i)}
              </div>
            ))}
          </div>
        ) : (
          <TaskTable {...{ d, rows, move, pick }} sorted={view === 2} />
        )}
      </section>
      <div className="talk">
        <section className="box pad">
          <h2>{t("نقاش داخلي", "Team discussion")}</h2>
          {d.messages.map((a, i) => (
            <p key={i}>{a}</p>
          ))}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await edit(d, (x, data) => {
                  x.messages.push(l(people[actor]) + " · " + msg);
                  log(data, id, ["رسالة فريق", "Team message"]);
                })
              )
                write("");
            }}
          >
            <textarea
              aria-label={t("رسالة", "Message")}
              value={msg}
              onChange={(e) => write(e.target.value)}
            />
            <button className="outline" disabled={!msg.trim()}>
              {t("إضافة تعليق", "Add comment")}
            </button>
          </form>
        </section>
      </div>
      {idx >= 0 && <TaskEditor d={d} index={idx} close={() => pick(-1)} />}
    </>
  );
}
// The on-screen keyboard can shrink the visual viewport without resizing the page.
function useNoteViewport(client: number, role: number) {
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const textarea = field.current;
    const form = textarea?.form;
    if (!textarea || !form) return;
    const viewport = window.visualViewport;
    let frame = 0;
    function reveal() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!form || !textarea || document.activeElement !== textarea) return;
        const top = (viewport?.offsetTop ?? 0) + 12;
        const height = (viewport?.height ?? window.innerHeight) - 24;
        const box = form.getBoundingClientRect();
        const target = box.height <= height ? box : textarea.getBoundingClientRect();
        const delta = target.top < top
          ? target.top - top
          : Math.min(target.top - top, Math.max(0, target.bottom - top - height));
        if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: "instant" });
      });
    }
    const observer = new ResizeObserver(reveal);
    observer.observe(form);
    textarea.addEventListener("focus", reveal);
    viewport?.addEventListener("resize", reveal);
    window.addEventListener("resize", reveal);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      textarea.removeEventListener("focus", reveal);
      viewport?.removeEventListener("resize", reveal);
      window.removeEventListener("resize", reveal);
    };
  }, [client, role]);
  return field;
}

function Clients() {
  const [query, set] = state(""),
    [owner, assign] = state(-1),
    [sort, toggle] = state(false),
    [drafts, setDrafts] = state<Record<number, string>>({}),
    [feedback, setFeedback] = state<Record<number, "saving" | "saved" | "error" | "">>({}),
    [c, pick] = state<number>(() => {
      const saved = window.history.state?.client;
      return Number.isInteger(saved) && clients[saved] ? saved : 0;
    });
  const noteField = useNoteViewport(c, actor);
  const profileTitle = useRef<HTMLHeadingElement>(null);
  const note = drafts[c] ?? "";
  const busy = feedback[c] === "saving";
  const locks = useRef(new Set<number>());
  function write(value: string) {
    setDrafts((current) => ({ ...current, [c]: value }));
    setFeedback((current) => ({ ...current, [c]: "" }));
  }
  const search = query.trim().toLowerCase();
  const filtered = query !== "" || owner !== -1;
  const list = clients
    .map((x, i) => ({ name: l(x), i }))
    .filter(
      ({ name, i }) =>
        [clients[i], contacts[i]].flat().join(" ").toLowerCase().includes(search) &&
        (owner < 0 || s.deals.some((a) => a.client === i && a.owner === owner)),
    );
  if (sort) list.sort((a, b) => a.name.localeCompare(b.name, locale()));
  const deals = s.deals.filter((x) => x.client === c);
  return (
    <>
      <div className="between clientsTitle">
        <h1>{t("العملاء", "Clients")}</h1>
        <div id="clientCloud" />
      </div>
      <div className="between wrap clientTools">
        <Filter {...{ query, set, owner, assign }} />
        <div className="actions">
        {filtered && (
          <button className="clearClients link" onClick={() => {
            set("");
            assign(-1);
            document.querySelector<HTMLInputElement>(".clientTools input")?.focus();
          }}>
            <X />{t("مسح الفلاتر", "Clear filters")}
          </button>
        )}
        <button aria-pressed={sort} onClick={() => toggle(!sort)}>
          {sort
            ? t("حسب الإضافة", "By creation")
            : t("ترتيب أبجدي", "Alphabetical")}
        </button>
        </div>
      </div>
      <div className="columns directory">
        <section className="box pad">
          {!list.length && <Empty />}
          {list.map(({ name, i }) => (
            <button
              className={"wide " + (c === i ? "selected" : "")}
              key={i}
              aria-pressed={c === i}
              aria-controls="clientProfile"
              onClick={(event) => {
                pick(i);
                if (event.detail === 0) {
                  requestAnimationFrame(() => profileTitle.current?.focus());
                }
                window.history.replaceState({ ...window.history.state, client: i }, "");
              }}
            >
              <Mark i={i} />
              <span className="clientIdentity"><strong>{name}</strong><small>{l(contacts[i])}</small></span>
            </button>
          ))}
        </section>
          <section id="clientProfile" className="box pad clientProfile" aria-label={l(clients[c])}>
            {!list.some((a) => a.i === c) && (
              <div className="outsideResults line" role="status">
                <CircleAlert />
                {t("الملف المفتوح خارج نتائج البحث", "Open profile outside results")} · {l(clients[c])}
              </div>
            )}
            <div className="between wrap">
              <div className="line">
                <Mark i={c} />
                <div>
                  <h2 ref={profileTitle} tabIndex={-1}>{l(clients[c])}</h2>
                  <small>{l(contacts[c])}</small>
                </div>
              </div>
              <a
                download="brief.txt"
                href={
                  "data:text/plain;charset=utf-8," +
                  encodeURIComponent(
                    l(clients[c]) +
                      " · " +
                      t("ملخص تجريبي", "Demo brief") +
                      "\n" +
                      deals.map((a) => l(a.name)).join("\n"),
                  )
                }
              >
                {t("تنزيل ملخص تجريبي", "Download demo brief")}
              </a>
            </div>
            <div className="profileBody">
              <div>
                <h3>{t("الفرص", "Opportunities")}</h3>
                {deals.map((a) => (
                  <button
                    className="wide"
                    key={a.id}
                    onClick={() => go("/pipeline/" + a.id)}
                  >
                    <Badge d={a} />
                    <span>{l(a.name)}</span>
                  </button>
                ))}
              </div>
              <div>
                <h3>{t("سجل التواصل الداخلي", "Internal contact notes")}</h3>
                {s.notes[c].map((a, i) => (
                  <p key={i} dir="auto">{a}</p>
                ))}
                {!actor && (
                  <form
                    key={c}
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!note.trim() || locks.current.has(c)) return;
                      const actions = e.currentTarget.querySelector(".noteActions");
                      const fromButton = document.activeElement === e.currentTarget.querySelector("button");
                      locks.current.add(c);
                      setFeedback((current) => ({ ...current, [c]: "saving" }));
                      const saved = await change((data) => {
                        data.notes[c].push(note.trim());
                        log(data, deals[0].id, ["سُجل تواصل", "Contact logged"]);
                      }, undefined, true);
                      locks.current.delete(c);
                      if (saved) setDrafts((current) => ({ ...current, [c]: "" }));
                      setFeedback((current) => ({ ...current, [c]: saved ? "saved" : "error" }));
                      requestAnimationFrame(() => {
                        if (!actions?.isConnected) return;
                        if (fromButton && document.activeElement === document.body) {
                          actions.querySelector<HTMLElement>("[role=status]")?.focus({ preventScroll: true });
                        }
                        actions.scrollIntoView({ block: "nearest" });
                      });
                    }}
                  >
                    <textarea
                      aria-label={t("ملاحظة داخلية", "Internal note")}
                      ref={noteField}
                      dir="auto"
                      readOnly={busy}
                      placeholder={t("اكتب ملاحظة للفريق", "Write a note for the team")}
                      value={note}
                      onChange={(e) => write(e.target.value)}
                    />
                    <div className="noteActions between wrap">
                      <small role="status" tabIndex={-1} className={feedback[c] === "error" ? "red" : ""}>
                        {feedback[c] === "error"
                          ? t("تعذّر الحفظ. حاول مجددًا.", "Save failed. Try again.")
                          : feedback[c] === "saved"
                            ? t("حُفظت الملاحظة على الجهاز", "Note saved on device")
                            : note.trim() ? t("مسودة غير محفوظة", "Unsaved draft") : ""}
                      </small>
                      <button disabled={busy || !note.trim()} className={note.trim() ? "primary" : "outline"}>
                        {busy ? t("جارٍ الحفظ", "Saving") : t("حفظ الملاحظة", "Save note")}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
            <h3>{t("سجل الأحداث", "Event log")}</h3>
            <Events
              events={s.events.filter((e) => deals.some((a) => a.id === e.id))}
            />
          </section>
      </div>
    </>
  );
}
function Team() {
  const [idx, pick] = state(-1);
  return (
    <>
      <div className="between wrap">
        <h1>{t("الفريق", "Team")}</h1>
        <div className="actions">
          <TimeLink />
          <WorkLink />
        </div>
      </div>
      <div className="columns">
        <section className="box pad">
          <h2>{t("تجربة الأدوار", "Demo roles")}</h2>
          {people.map((p, i) => (
            <button
              className="wide"
              key={i}
              onClick={() => {
                setRole(i);
                go("/projects");
              }}
            >
              <Avatar i={i} />
              {l(p)} · {i ? t("منفّذ", "Contributor") : t("مديرة", "Manager")}
              {actor === i && <Check />}
            </button>
          ))}
        </section>
        <section className="box pad">
          <h2>{t("قالب المشاريع الجديدة", "New project template")}</h2>
          {s.template.map((a, i) => (
            <button
              key={i}
              className="wide"
              disabled={!!actor}
              onClick={() => pick(i)}
            >
              {l(a.title)} · {l(people[a.owner])}
              <PenLine />
            </button>
          ))}
          {!actor && (
            <button className="link" onClick={() => pick(s.template.length)}>
              <Plus />
              {t("إضافة مهمة", "Add task")}
            </button>
          )}
        </section>
      </div>
      {idx >= 0 && <TaskEditor index={idx} close={() => pick(-1)} />}
    </>
  );
}
function Reports() {
  const [deal, set] = state<number>(history.state?.reportDeal ?? 0),
    [when, dateSet] = state<string>(history.state?.reportDate ?? "");
  useEffect(() => {
    history.replaceState({ ...history.state, reportDeal: deal, reportDate: when }, "");
  }, [deal, when]);
  const rows = s.deals.filter((d) => !d.archived),
    won = rows.filter((d) => d.stage === 3);
  return (
    <>
      <h1>{t("التقارير", "Reports")}</h1>
      <Stalled rows={rows} />
      <div className="columns">
        <section className="box pad">
          <h2>
            {t("الفرص الفائزة من الإجمالي", "Won opportunities")} · {won.length}
            /{rows.length}
          </h2>
          <Progress tasks={won.flatMap((d) => d.tasks)} />
          {rows.map((d) => (
            <button
              className="wide"
              data-report={"deal-" + d.id}
              key={d.id}
              onClick={() => go("/pipeline/" + d.id)}
            >
              {l(d.name)}
              <Badge d={d} />
              <small>
                {age(d.since)} {t("يوم في المرحلة", "days in stage")}
              </small>
            </button>
          ))}
        </section>
        <section className="box pad">
          <h2>{t("سجل الأحداث · الرياض", "Event log · Riyadh")}</h2>
          <div className="actions reportFilters">
            <select
              aria-label={t("الفرصة", "Deal")}
              value={deal}
              onChange={(e) => set(+e.target.value)}
            >
              <option value="0">{t("الكل", "All")}</option>
              {s.deals.map((d) => (
                <option key={d.id} value={d.id}>
                  {l(d.name)}
                </option>
              ))}
            </select>
            <input
              aria-label={t("التاريخ", "Date")}
              type="date"
              value={when}
              onChange={(e) => dateSet(e.target.value)}
            />
          </div>
          <Events
            events={s.events.filter(
              (a) =>
                (!deal || deal === a.id) && (!when || day(0, a.time) === when),
            )}
          />
        </section>
      </div>
    </>
  );
}
function App() {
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
      const h = setTimeout(() => setMessage({ text: "", error: false }), message.error ? 6000 : 3000);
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
  useLayoutEffect(() => syncCloud(!!s && !failed && !guest && actor === 0), [location.pathname, location.search, guest, actor, !!s, failed, en]);
  const route = location.pathname + location.search;
  const lastRoute = useRef(route);
  useLayoutEffect(() => {
    if (lastRoute.current === route) return;
    lastRoute.current = route;
    const main = document.querySelector("main");
    if (!main || !s || failed) return;
    const targeted = ["reports", "receipt", "pipeline", "billing"].includes(path);
    if (!targeted || main.querySelector(".aging")) return;
    let destination: HTMLElement | null = null;
    if (path === "reports") {
      destination = Array.from(main.querySelectorAll<HTMLElement>("[data-report]"))
        .find(el => el.dataset.report === history.state?.reportSource) ?? null;
    } else if (path === "pipeline" && id) {
      destination = main.querySelector(".detail h2");
    } else if (path === "billing") {
      if (id) destination = main.querySelector(".ledgerPanel h2");
      if (!destination && location.search.includes("filter="))
        destination = main.querySelector(".ledgerList .active");
    }
    destination ??= main.querySelector("h1");
    if (!destination) return;
    if (destination.matches("h1,h2")) destination.tabIndex = -1;
    destination.focus({ preventScroll: true });
    destination.scrollIntoView({ block: "nearest" });
  }, [route]);
  const review = new URLSearchParams(location.search).get("review");
  const reviewing =
    review !== null && (path === "portal" || path === "projects") && d?.stage === 3;
  const page =
    path === "handoff" ? (d ? <HandoffPage d={d}/> : <Empty/>) :
    new URLSearchParams(location.search).has("scope") &&
    d?.stage === 3 &&
    (guest || path === "projects") ? (
      <ScopePage d={d} guest={guest} />
    ) : reviewing ? (
      <ReviewPage d={d} guest={guest} index={Number(review) - 1} />
    ) : path === "changes" && !actor && d?.stage===3 ? (
      <ChangeReview d={d}/>
    ) : path === "deliveries" ? (
      <Deliveries />
    ) : path === "receipt" && d?.account && !actor ? (
      <ReceiptPage d={d} />
    ) : path === "catalog" ? (
      <Catalog />
    ) : path === "billing" && !actor ? (
      <Billing />
    ) : path === "time" ? (
      <TimePage />
    ) : path === "workload" ? (
      <Workload />
    ) : path === "calendar" ? (
      <CalendarPage />
    ) : path === "clients" ? (
      <Clients />
    ) : path === "team" ? (
      <Team />
    ) : path === "reports" ? (
      <Reports />
    ) : guest && d ? (
      <Portal d={d} />
    ) : path === "quotes" && d && !actor && d.stage !== 4 && !d.archived ? (
      <QuotePage d={d} />
    ) : path === "projects" && d?.stage === 3 ? (
      <Project d={d} />
    ) : ["pipeline", "today", "projects"].includes(path) &&
      (!id || path === "pipeline") ? (
      <Desk />
    ) : (
      <>
        <Back />
        <Empty />
      </>
    );
  return (
    <>
      <Header />
      <div className="workspaceNotice">
        <div role={message.error ? "alert" : "status"} aria-atomic="true"
          className={"statusLine " + (message.error ? "saveError" : msg ? "saved" : "")}>
          {msg ? (
            <>
              {message.error ? <CircleAlert aria-hidden="true" /> : <CheckCircle2 aria-hidden="true" />}
              {msg}
            </>
          ) : (
            <small>{t("بيانات تجريبية محلية", "Local demo data")}</small>
          )}
        </div>
        {!guest && !actor && <div id="workspaceCloud" />}
      </div>
      <main
        onClickCapture={path === "reports" ? (event) => {
          const source = (event.target as Element).closest<HTMLElement>("[data-report]");
          if (source) history.replaceState({ ...history.state, reportSource: source.dataset.report }, "");
        } : undefined}
        key={
          location.pathname +
          (reviewing
            ? String(review)
            : path === "time" && !new URLSearchParams(location.search).has("task")
            ? ""
            : path === "workload"
              ? location.search.replace(/([?&]date=)[^&]+/, "$1")
              : location.search)
        }
        className={reviewing ? "reviewPage" : guest ? "client" : ""}
      >
        {failed ? (
          <>
            <p>
              {t("تعذّر فتح البيانات المحلية", "Unable to open local storage")}
            </p>
            <button onClick={load}>{t("إعادة المحاولة", "Retry")}</button>
          </>
        ) : s ? (
          page
        ) : (
          <p>{t("جارٍ التحميل…", "Loading…")}</p>
        )}
      </main>
      <footer className="between wrap">
        <small>
          {t(
            "مساحة تجريبية · بيانات وهمية فقط",
            "Demo workspace · Fictional data only",
          )}
        </small>
        {!guest && !actor && (
          <button onClick={() => ask(true)}>
            <RotateCcw />
            {t("إعادة ضبط العينة", "Reset sample")}
          </button>
        )}
      </footer>
      {reset && (
        <Dialog
          title={t(
            "استبدال جميع تعديلاتك بالعينة الأصلية؟",
            "Replace all changes with sample data?",
          )}
          close={() => ask(false)}
        >
          <button
            className="primary"
            onClick={async () => {
              try {
                s = await transact(undefined, true);
                fail(false);
                ask(false);
                go("/today");
              } catch {
                notify(t("تعذرت الاستعادة", "Reset failed"), true);
              }
            }}
          >
            {t("تأكيد إعادة الضبط", "Confirm reset")}
          </button>
        </Dialog>
      )}
    </>
  );
}
try {
  en = localStorage.getItem("fd-l") === "en";
} catch {}
if (location.pathname === "/") history.replaceState({}, "", "/today");
createRoot(document.getElementById("root")!).render(<App />);

function TaskTable({
  d,
  rows,
  move,
  pick,
  sorted,
}: {
  d: Deal;
  rows: (Task & { i: number })[];
  move: (i: number, n: number) => void;
  pick: (i: number) => void;
  sorted: boolean;
}) {
  const labels = [
    t("المهمة", "Task"),
    t("المسؤول", "Owner"),
    t("الاستحقاق", "Due"),
    t("الحالة", "Status"),
    t("التبعيات", "Dependencies"),
    t("الإجراء", "Action"),
  ];
  const ordered = [...rows].sort((a, b) => a.due.localeCompare(b.due));
  const ready = ordered.find(
    (a) =>
      a.status !== 2 &&
      (a.dep < 0 || d.tasks[a.dep].status === 2) &&
      (!actor || a.owner === actor),
  );
  if (!rows.length) return <Empty />;
  return (
    <table className="workTable">
      <thead>
        <tr>
          {labels.map((a) => (
            <th key={a}>{a}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {(sorted
          ? ordered
          : [...rows].sort(
              (a, b) => Number(a.status === 2) - Number(b.status === 2),
            )
        ).map(({ i, title, due, dep, owner, status }) => {
          const before = d.tasks[dep],
            blocked = before && before.status !== 2,
            late = status !== 2 && due < day(),
            other = !!actor && owner !== actor;
          const reason = s.time?.timers.some((r) => r.key === d.id + "-" + i)
            ? t("أنه المؤقت أولًا", "End timer first")
            : frozen(d, d.tasks[i])
              ? t("تم التسليم", "Delivered")
              : other
                ? t("لمسؤول المهمة فقط", "Owner only")
                : blocked
                  ? t("بانتظار إكمال", "Waiting for")
                  : null;
          const next = i === ready?.i;
          return (
            <tr key={i} className={"task " + (next ? "next" : "")}>
              <td>
                <strong>{l(title)}</strong>
                <TimeLink taskKey={d.id + "-" + i} />
                {next && (
                  <small className="line link">
                    <ArrowUpRight />
                    {t("الإجراء التالي", "Next action")}
                  </small>
                )}
              </td>
              <td data-col={labels[1]}>
                <span className="line">
                  <Avatar i={owner} />
                  {l(people[owner])}
                </span>
              </td>
              <td data-col={labels[2]}>
                <button
                  className="dueLink"
                  onClick={() => go("/calendar?date=" + due + "&project=" + id)}
                >
                  {date(due)}
                </button>
                {late && (
                  <small className="red line">
                    <CircleAlert />
                    {t("متأخرة", "Overdue")}
                  </small>
                )}
              </td>
              <td data-col={labels[3]}>
                <select
                  aria-label={l(title)}
                  className={"state s" + status}
                  disabled={!!reason}
                  value={status}
                  onChange={(e) => move(i, +e.target.value)}
                >
                  <Options items={statuses()} />
                </select>
              </td>
              <td data-col={labels[4]}>
                {before ? (
                  <span className="line">
                    {blocked ? <LockKeyhole /> : <CheckCircle2 />}
                    <span>
                      {blocked && (
                        <small>{t("بانتظار إكمال", "Waiting for")}</small>
                      )}
                      {l(before.title)}
                    </span>
                  </span>
                ) : (
                  t("مستقلة", "Independent")
                )}
              </td>
              <td>
                <div className="line">
                  {status === 2 ? (
                    <span className="line link">
                      <CheckCircle2 />
                      {t("أُنجزت", "Done")}
                    </span>
                  ) : reason ? (
                    <small className="line">
                      <LockKeyhole />
                      {blocked && !other ? t("محجوبة", "Blocked") : reason}
                    </small>
                  ) : (
                    <button
                      className={next ? "primary" : "outline"}
                      onClick={() => move(i, 2)}
                    >
                      <Check />
                      {t("إنهاء", "Finish")}
                    </button>
                  )}
                  {!actor && !frozen(d, d.tasks[i]) && (
                    <button
                      aria-label={t("تعديل", "Edit")}
                      onClick={() => pick(i)}
                    >
                      <PenLine />
                    </button>
                  )}
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
function StageLog({ d }: { d: Deal }) {
  const history = [
    ...(d.history || []),
    { stage: d.stage, start: d.since, end: day() },
  ];
  return (
    <section className="history">
      <h3>{t("سجل المراحل", "Stage history")}</h3>
      {history.map((h, i) => (
        <div className="between" key={i}>
          <div>
            <b>{stages()[h.stage]}</b>
            <small>
              {date(h.start)} {h.start.slice(0, 4)} —{" "}
              {i === history.length - 1
                ? t("الآن", "Now")
                : date(h.end) + " " + h.end.slice(0, 4)}
            </small>
          </div>
          <span>
            {age(h.start) === age(h.end)
              ? t("أقل من يوم", "< 1 day")
              : age(h.start) -
                age(h.end) +
                " " +
                t("يوم", age(h.start) - age(h.end) === 1 ? "day" : "days")}
          </span>
        </div>
      ))}
      {!d.history?.length && (
        <small>
          {t("لا توجد انتقالات سابقة مسجلة", "No prior transitions recorded")}
        </small>
      )}
    </section>
  );
}
function Stalled({ rows }: { rows: Deal[] }) {
  const [limit, set] = state<number>(history.state?.limit || 3);
  useEffect(() => {
    history.replaceState({ ...history.state, limit }, "");
  }, [limit]);
  const issues = rows
    .filter((d) => d.stage < 3 && (age(d.since) >= limit || d.date < day()))
    .sort((a, b) => a.since.localeCompare(b.since));
  return (
    <section className="box pad stalledReport">
      <div className="stallSummary">
        <div className="between wrap">
          <h2 className="line">
            <CircleAlert />
            {t("فرص تحتاج متابعة", "Stalled opportunities")} ({issues.length})
          </h2>
          <select
            aria-label={t("مدة التعثر", "Stall threshold")}
            value={limit}
            onChange={(e) => set(+e.target.value)}
          >
            {[1, 3, 7, 14].map((n) => (
              <option key={n} value={n}>
                {n} {t("أيام أو أكثر", "days or more")}
              </option>
            ))}
          </select>
        </div>
        <p>
          {t(
            "الفرص المفتوحة التي تجاوزت موعدها أو بلغت المدة المحددة في مرحلتها.",
            "Open deals past their due date or at the stage threshold.",
          )}
        </p>
      </div>
      <div className="stallList">
        {!issues.length && <Empty />}
        {issues.map((d) => (
          <button
            className="wide stalled"
            data-report={"stalled-" + d.id}
            key={d.id}
            onClick={() => go("/pipeline/" + d.id)}
          >
            <span>{l(d.name)}</span>
            <Badge d={d} />
            <span>
              {age(d.since)} {t("يوم", "days")}
            </span>
            {d.date < day() && (
              <span className="red">{t("فات الموعد", "Overdue")}</span>
            )}
            <span className="line link">
              {t("عرض السجل", "View record")}
              <ExternalLink />
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
function CalendarPage() {
  const params = new URLSearchParams(location.search),
    initial = +String(params.get("project") || 0);
  const items = slots(s),
    first =
      items.find((a) => a.id === initial && !a.complete) ||
      items.find((a) => a.id === initial);
  const given = params.get("date") || "";
  const [cursor, focus] = state(
    /^20\d\d-\d\d-\d\d$/.test(given) && Number.isFinite(Date.parse(given))
      ? given
      : first?.date || day(),
  );
  const [weekly, setWeek] = state(false),
    [owner, assign] = state(-1),
    [project, filter] = state(initial),
    [picked, select] = state(""),
    [choice, choose] = state<string[]>([]),
    [editSlot, open] = state<Slot | null>(null),
    [undo, remember] = state<{ slot: Slot; previous: string } | null>(null),
    [err, error] = state("");
  const days = period(cursor, weekly),
    start = weekly ? days[0] : month(cursor, 0),
    end = weekly ? days[6] : plus(month(cursor, 1), -1);
  const entries = items.filter(
    (a) =>
      (owner < 0 || a.owner === owner) &&
      (!project || project === a.id) &&
      a.date >= start &&
      a.date <= end,
  );
  const shown = entries.filter((a) => !picked || a.date === picked),
    selected = entries.filter((a) => choice.includes(a.key));
  const all = shown.length > 0 && shown.every((a) => choice.includes(a.key));
  const shift = (n: number) => {
    focus(weekly ? plus(cursor, n * 7) : month(cursor, n));
    select("");
    choose([]);
  };
  const fmt = (a: string, options: Intl.DateTimeFormatOptions) =>
    new Date(a + "T12:00Z").toLocaleDateString(locale(), options);
  const heading = weekly
    ? date(start) + " – " + date(end) + " · " + end.slice(0, 4)
    : fmt(cursor, { year: "numeric", month: "long" });
  const toggle = (list: Slot[], on: boolean) =>
    choose(
      on
        ? [...new Set([...choice, ...list.map((x) => x.key)])]
        : choice.filter((k) => !list.some((a) => a.key === k)),
    );
  function download() {
    const url = URL.createObjectURL(
      new Blob([calendarFile(selected, l)], {
        type: "text/calendar;charset=utf-8",
      }),
    );
    const el = document.createElement("a");
    el.href = url;
    el.download = "flowdesk-" + start + ".ics";
    el.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  const Prev = en ? ChevronLeft : ChevronRight,
    Next = en ? ChevronRight : ChevronLeft;
  return (
    <>
      {initial !== 0 && (
        <Back
          url={"/projects/" + initial}
          text={t("العودة للمشروع", "Return to project")}
        />
      )}
      <div className="between wrap">
        <div className="line wrap">
          <h1>{t("تقويم الفريق", "Team calendar")}</h1>
          <WorkLink anchor={cursor === day() ? planningStart() : cursor} />
        </div>
        <div className="actions">
          <select
            aria-label={t("مسؤول الموعد", "Calendar owner")}
            value={owner}
            onChange={(e) => {
              assign(+e.target.value);
              select("");
              choose([]);
            }}
          >
            <option value="-1">{t("كل الفريق", "All members")}</option>
            <Options items={people} />
          </select>
          <select
            aria-label={t("تصفية حسب السجل", "Filter record")}
            value={project}
            onChange={(e) => {
              filter(+e.target.value);
              select("");
              choose([]);
            }}
          >
            <option value="0">{t("الفرص والمشاريع", "All records")}</option>
            {s.deals
              .filter((d) => d.stage !== 4 && !d.archived)
              .map((d) => (
                <option key={d.id} value={d.id}>
                  {l(d.name)}
                </option>
              ))}
          </select>
        </div>
      </div>
      <div className="between wrap calbar">
        <div className="line">
          <button
            className="outline"
            aria-label={t("السابق", "Previous")}
            onClick={() => shift(-1)}
          >
            <Prev />
          </button>
          <h2>{heading}</h2>
          <button
            className="outline"
            aria-label={t("التالي", "Next")}
            onClick={() => shift(1)}
          >
            <Next />
          </button>
        </div>
        <div className="line">
          <button
            className="outline"
            onClick={() => {
              focus(day());
              choose([]);
              select("");
            }}
          >
            {t("العودة لليوم", "Today")}
          </button>
          <div className="tabs">
            {[t("شهر", "Month"), t("أسبوع", "Week")].map((a, i) => (
              <button
                key={a}
                className={weekly === !!i ? "active" : ""}
                onClick={() => {
                  setWeek(!!i);
                  select("");
                  choose([]);
                }}
              >
                {a}
              </button>
            ))}
          </div>
        </div>
      </div>
      {undo && (
        <div className="between wrap notice">
          <span>
            {t("تغير موعد", "Rescheduled")} {l(undo.slot.title)} ·{" "}
            {date(undo.slot.date, true)}
          </span>
          <button
            className="outline"
            onClick={async () => {
              if (
                await change((data) => {
                  reschedule(data, undo.slot, undo.previous, actor);
                })
              ) {
                focus(undo.previous);
                select("");
                remember(null);
                error("");
              } else
                error(
                  t(
                    "لم يعد التراجع آمنًا. تحقق من الموعد والتبعيات.",
                    "Cannot undo. Check dependencies and current date.",
                  ),
                );
            }}
          >
            <RotateCcw />
            {t("تراجع", "Undo")}
          </button>
        </div>
      )}
      {err && (
        <p role="alert" className="red">
          {err}
        </p>
      )}
      <div className="planner">
        <section className="gridPane">
          <div className={"calendar box " + (weekly ? "week" : "")}>
            {days.slice(0, 7).map((v) => (
              <strong key={v}>{fmt(v, { weekday: "short" })}</strong>
            ))}
            {days.map((v) => {
              const list = entries.filter((a) => a.date === v),
                other = v < start || v > end;
              return (
                <button
                  key={v}
                  aria-label={date(v, true)}
                  disabled={other}
                  className={
                    (picked === v ? "chosen " : "") +
                    (v === day() ? "current" : "")
                  }
                  onClick={() => {
                    select(picked === v ? "" : v);
                    focus(v);
                  }}
                >
                  <span>{Number(v.slice(-2))}</span>
                  {list.slice(0, weekly ? 20 : 2).map((a) => (
                    <b
                      key={a.key}
                      title={
                        l(a.title) + (a.index < 0 ? "" : " · " + l(a.project))
                      }
                      className={
                        a.complete ? "closed" : a.index < 0 ? "deal" : ""
                      }
                    >
                      {a.complete ? "✓ " : a.index < 0 ? "◇ " : "• "}
                      {a.index < 0
                        ? l(a.title)
                        : l(a.project).split(" ")[0] + " · " + l(a.title)}
                    </b>
                  ))}
                  {list.length > (weekly ? 20 : 2) && (
                    <small>+{list.length - (weekly ? 20 : 2)}</small>
                  )}
                </button>
              );
            })}
          </div>
          <p className="line">
            {t(
              "◇ فرصة  ·  • مهمة  ·  ✓ مكتملة",
              "◇ Deal  ·  • Task  ·  ✓ Completed",
            )}
          </p>
        </section>
        <section className="box agenda">
          <div className="between wrap">
            <h2>
              {picked ? date(picked) : t("المواعيد", "Agenda")} ({shown.length})
            </h2>
            {picked && (
              <button className="link" onClick={() => select("")}>
                {t("عرض الكل", "View all")}
              </button>
            )}
          </div>
          <div className="between wrap">
            <label className="line">
              <input
                type="checkbox"
                disabled={!shown.length}
                checked={all}
                onChange={() => toggle(shown, !all)}
              />
              {t("تحديد الكل", "Select all")}
            </label>
            <button
              className="outline"
              disabled={!selected.length}
              onClick={download}
            >
              <Download /> ICS ({selected.length})
            </button>
          </div>
          <div className="slotList">
            {!shown.length && <Empty />}
            {shown.map((a) => (
              <div className="appointment" key={a.key}>
                <input
                  type="checkbox"
                  aria-label={l(a.title)}
                  checked={choice.includes(a.key)}
                  onChange={(e) => toggle([a], e.target.checked)}
                />
                <div>
                  <button
                    className="slotTitle"
                    onClick={() =>
                      go((a.index < 0 ? "/pipeline/" : "/projects/") + a.id)
                    }
                  >
                    {l(a.title)}
                    <ExternalLink />
                  </button>
                  <small>
                    {a.index < 0 ? t("فرصة", "Opportunity") : l(a.project)} ·{" "}
                    {l(people[a.owner])}
                  </small>
                  <span className={!a.complete && a.date < day() ? "red" : ""}>
                    {date(a.date)}{" "}
                    {a.complete
                      ? t("· مكتملة", "· Done")
                      : a.date < day()
                        ? t("· متأخرة", "· Overdue")
                        : ""}
                  </span>
                </div>
                {a.index >= 0 && find(s, a.id).tasks[a.index].fixed ? (
                  <LockKeyhole />
                ) : (
                  !a.complete &&
                  (!actor || (a.index >= 0 && a.owner === actor)) && (
                    <button
                      aria-label={t("إعادة جدولة ", "Reschedule ") + l(a.title)}
                      className="link"
                      onClick={() => open(a)}
                    >
                      <CalendarClock />
                    </button>
                  )
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
      {editSlot && (
        <MoveDate
          slot={editSlot}
          close={() => open(null)}
          saved={(slot) => {
            remember({ slot, previous: editSlot.date });
            focus(slot.date);
            select("");
            error("");
            choose([]);
            open(null);
          }}
        />
      )}
    </>
  );
}
function MoveDate({
  slot,
  close,
  saved,
}: {
  slot: Slot;
  close: () => void;
  saved: (a: Slot) => void;
}) {
  const [value, set] = state(slot.date),
    [failed, fail] = state(false);
  const d = s.deals.find((a) => a.id === slot.id),
    bad = d && conflict(d, slot.index, value);
  return (
    <Dialog title={t("إعادة جدولة", "Reschedule")} close={close}>
      <h3>{l(slot.title)}</h3>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await change((data) => {
              reschedule(data, slot, value, actor);
            })
          )
            saved({ ...slot, date: value });
          else fail(true);
        }}
      >
        <label>
          {t("الموعد الجديد", "New date")}
          <input
            type="date"
            min="2000-01-01"
            max="2099-12-31"
            required
            value={value}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        {bad && (
          <p role="alert" className="red">
            {t("تعارض في ترتيب المهام مع", "Dependency date conflict with")}{" "}
            {l(bad.title)} · {date(bad.due, true)}
          </p>
        )}
        {failed && (
          <p role="alert">
            {t(
              "تغيّر السجل أو تعذر الحفظ. أعد فتحه.",
              "Record changed or save failed. Reopen the item.",
            )}
          </p>
        )}
        <button className="primary" disabled={!!bad || value === slot.date}>
          {t("حفظ الموعد", "Save date")}
        </button>
      </form>
    </Dialog>
  );
}

function duration(n: number) {
  return !en && n === 2 ? "يومان" : n + " " + t("أيام", "days");
}
function kitInfo(index: number) {
  const items = kits[index].items.map((i) => services[i]);
  return {
    items,
    price: items.reduce((sum, a) => sum + a.price, 0),
    days: items.reduce((sum, a) => sum + a.scope.days, 0),
  };
}
function Artwork({ index }: { index: number }) {
  return (
    <svg
      className="art"
      viewBox="0 0 340 214"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
      strokeWidth="1.7"
    >
      <defs>
        <pattern id="pin" width="14" height="14" patternUnits="userSpaceOnUse">
          <circle
            cx="2"
            cy="2"
            r=".9"
            stroke="none"
            fill="currentColor"
            opacity=".24"
          />
        </pattern>
      </defs>
      <rect width="340" height="214" stroke="none" fill="url(#pin)" />
      <g transform="translate(170 105) rotate(-9)">
        <rect
          x="-105"
          y="-58"
          width="220"
          height="144"
          rx="9"
          fill="currentColor"
        />
        <rect x="-111" y="-66" width="220" height="144" rx="9" fill="#fff" />
        <path d="M-111 -42H109" />
        {[-98, -89, -80].map((x) => (
          <circle key={x} cx={x} cy="-54" r="2.3" fill="currentColor" />
        ))}
        {index === 0 ? (
          <>
            <path d="M-92 -18H1M-92 -7H-21" strokeWidth="6" />
            <path d="M-92 9H-10M-92 17H-30" />
            <rect
              x="-92"
              y="34"
              width="41"
              height="15"
              rx="4"
              fill="currentColor"
            />
            <rect
              x="19"
              y="-24"
              width="70"
              height="84"
              fill="#c6ede3"
              stroke="none"
            />
            <path d="M19 60V22L54 -13L89 22V60Z" fill="currentColor" />
            <path d="M37 60V27H72V60" stroke="white" strokeWidth="4" />
            <path d="M-3 37L28 54L12 57L8 73Z" fill="#fff" strokeWidth="3" />
          </>
        ) : index === 1 ? (
          <>
            <circle cx="-45" cy="18" r="41" />
            <path d="M-86 59L-45 -23L-4 59L-45 18Z" fill="currentColor" />
            {[0, 1, 2].map((n) => (
              <rect
                key={n}
                x="21"
                y={-25 + n * 30}
                width="65"
                height="23"
                fill="currentColor"
                opacity={1 - n * 0.3}
              />
            ))}
          </>
        ) : (
          <>
            {[-40, 22, 84].map((x, i) => (
              <g key={i} transform={"translate(" + (x - 42) + " -24)"}>
                <rect
                  width="47"
                  height="83"
                  rx="7"
                  fill={i === 1 ? "currentColor" : "white"}
                />
                <path
                  stroke={i === 1 ? "white" : "currentColor"}
                  d="M8 12H38M8 19H30M8 68H38"
                />
                <circle
                  cx="23"
                  cy="43"
                  r="13"
                  fill={i === 1 ? "white" : "currentColor"}
                />
              </g>
            ))}
          </>
        )}
      </g>
    </svg>
  );
}
function Catalog() {
  const [index, pick] = state(0),
    [service, switchTab] = state(false),
    [choosing, show] = state(false);
  const list = s.deals.filter((x) => x.stage < 3 && !x.archived && !latest(x));
  const [deal, select] = state(list[0]?.id);
  const k = kits[service ? 0 : index],
    info = kitInfo(service ? 0 : index),
    icons = [Monitor, PenTool, Smartphone];
  const single = services[index];
  return (
    <>
      <div className="heading">
        <div>
          <small className="line">
            <Layers />
            {t("نطاق العمل والأسعار التجريبية", "Demo scope and pricing")}
          </small>
          <h1>{t("كتالوج الخدمات", "Service catalog")}</h1>
        </div>
      </div>
      <div className="catalog">
        <section className="box library">
          <div className="tabs">
            {[t("الباقات", "Packages"), t("الخدمات", "Services")].map(
              (name, i) => (
                <button
                  key={name}
                  aria-label={name}
                  className={service === !!i ? "active" : ""}
                  onClick={() => {
                    pick(0);
                    switchTab(!!i);
                  }}
                >
                  {name} <b>{i ? services.length : kits.length}</b>
                </button>
              ),
            )}
          </div>
          {(service ? services : kits).map((a, i) => {
            const Icon = service ? Layers : icons[i];
            return (
              <button
                key={i}
                aria-pressed={index === i}
                className={"wide " + (index === i ? "selected" : "")}
                onClick={() => {
                  pick(i);
                  if (matchMedia("(max-width:680px)").matches)
                    requestAnimationFrame(() =>
                      document
                        .querySelector(".kit")
                        ?.scrollIntoView({ block: "start" }),
                    );
                }}
              >
                <span className={"mark a" + (i % 3)}>
                  <Icon />
                </span>
                <span className="grow">
                  {l("name" in a ? a.name : a.title)}
                  <small>
                    {"items" in a
                      ? !en && a.items.length === 2
                        ? "مرحلتان"
                        : a.items.length + " " + t("مراحل", "phases")
                      : duration(a.scope.days)}
                  </small>
                </span>
                <bdi>{money("price" in a ? a.price : kitInfo(i).price)}</bdi>
              </button>
            );
          })}
        </section>
        <section className="box kit">
          <div className="featureBand">
            <div>
              <small>
                {service
                  ? t("خدمة مستقلة", "Single service")
                  : t("باقة متكاملة", "Service package")}{" "}
                · <bdi dir="ltr">FD-0{index + 1}</bdi>
              </small>
              <h2>{l(service ? single.title : k.name)}</h2>
              <p>{l(service ? single.scope.output : k.description)}</p>
              <div className="line">
                <strong>
                  <bdi>{money(service ? single.price : info.price)}</bdi>
                </strong>
                <span>·</span>
                <span>
                  {duration(service ? single.scope.days : info.days)}{" "}
                  {t("تقريبًا", "estimated")}
                </span>
              </div>
              {!actor && (
                <button
                  className="primary launch"
                  onClick={() => {
                    select(list[0]?.id);
                    show(true);
                  }}
                >
                  <Plus />
                  {t("إنشاء عرض من الاختيار", "Create quote from selection")}
                </button>
              )}
            </div>
            <Artwork index={service ? [0, 0, 0, 1, 1, 2, 2][index] : index} />
          </div>
          <div className="pad">
            <h2>{t("خطة التنفيذ", "Delivery plan")}</h2>
            {(service ? [single] : info.items).map((a, i) => (
              <div key={i} className="phaseRow">
                <b className="ordinal">{i + 1}</b>
                <div>
                  <strong>{l(a.title)}</strong>
                  <small>{l(a.scope.output)}</small>
                  <div className="stepLabels">
                    {a.scope.steps.map((step, j) => (
                      <span className="line" key={j}>
                        <Check />
                        {l(step)}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <bdi>{money(a.price)}</bdi>
                  <small>{duration(a.scope.days)}</small>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
      {choosing && (
        <Dialog
          title={t("اختر فرصة للعرض", "Choose an opportunity")}
          close={() => show(false)}
        >
          {list.length ? (
            <>
              <label>
                {t("فرصة بلا عرض سابق", "Opportunity without a quote")}
                <select value={deal} onChange={(e) => select(+e.target.value)}>
                  {list.map((a) => (
                    <option key={a.id} value={a.id}>
                      {l(a.name)} · {l(clients[a.client])}
                    </option>
                  ))}
                </select>
              </label>
              <p>
                {t(
                  "لإضافة خدمة إلى مسودة موجودة، افتح الكتالوج من محرّر العرض.",
                  "For existing drafts, use the catalog in the quote editor.",
                )}
              </p>
              <button
                className="primary"
                disabled={!list.some((a) => a.id === deal)}
                onClick={() =>
                  go(
                    "/quotes/" +
                      deal +
                      "?" +
                      (service ? "service" : "kit") +
                      "=" +
                      index,
                  )
                }
              >
                {t("فتح المحرر", "Open editor")}
              </button>
            </>
          ) : (
            <>
              <p>
                {t(
                  "كل الفرص لها عروض. أضف فرصة أو افتح مسودة.",
                  "All opportunities have quotes. Add a deal or open a draft.",
                )}
              </p>
              <button className="primary" onClick={() => go("/pipeline")}>
                {t("الفرص", "Pipeline")}
              </button>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
function CatalogPicker({
  q,
  close,
  apply,
}: {
  q: Quote;
  close: () => void;
  apply: (a: Quote) => void;
}) {
  const [single, set] = state(false);
  return (
    <Dialog
      title={t("اختيار من الكتالوج", "Choose from catalog")}
      close={close}
    >
      <div className="tabs">
        <button
          type="button"
          className={single ? "" : "active"}
          onClick={() => set(false)}
        >
          {t("الباقات", "Packages")}
        </button>
        <button
          type="button"
          className={single ? "active" : ""}
          onClick={() => set(true)}
        >
          {t("الخدمات", "Services")}
        </button>
      </div>
      <p>
        {single
          ? t("أضف بندًا ومرحلة إلى العرض الحالي.", "Append an item and phase.")
          : t(
              "اختيار باقة يستبدل البنود الحالية ويلغي الخصم. لا تتغير النسخة المحفوظة قبل الحفظ.",
              "Choosing a package replaces lines and resets the discount. Nothing is committed until saved.",
            )}
      </p>
      {(single ? services : kits).map((a, i) => (
        <button
          className="wide"
          type="button"
          disabled={single && q.lines.length >= 50}
          key={i}
          onClick={() => apply(insert(q, single ? "service" : "kit", i))}
        >
          <Plus />
          {l("name" in a ? a.name : a.title)}
          <bdi>{money("price" in a ? a.price : kitInfo(i).price)}</bdi>
        </button>
      ))}
    </Dialog>
  );
}
function ScopePreview({ q }: { q: Quote }) {
  const phases = milestones(q, []);
  return phases.length ? (
    <section className="scope">
      <strong>{q.bundle ? l(q.bundle) : t("المخرجات", "Deliverables")}</strong>
      {phases.map((a, i) => (
        <div className="line" key={i}>
          <span className="ordinal">{i + 1}</span>
          {l(a.output)} · {duration(a.days)}
        </div>
      ))}
    </section>
  ) : null;
}
function PayFlag({ data: b }: { data: ReturnType<typeof balance> }) {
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
function Summary({ data: b }: { data: ReturnType<typeof balance> }) {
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
function FollowUp() {
  const open = s.deals
    .filter(
      (a) =>
        isCurrentContract(a) &&
        balance(a).remaining &&
        (!a.account || a.account.due <= day()),
    )
    .sort((a, b) => (a.account?.due || "").localeCompare(b.account?.due || ""));
  return !actor && open.length ? (
    <section className="box pad recent">
      <strong className="line">
        <Wallet />
        {t("متابعة المستحقات", "Receivables to review")}
      </strong>
      {open.map((a) => (
        <button
          key={a.id}
          className="wide"
          onClick={() => go("/billing/" + a.id)}
        >
          <span className="grow">{l(a.name)}</span>
          <PayFlag data={balance(a)} />
          <bdi>{money(balance(a).remaining)}</bdi>
        </button>
      ))}
    </section>
  ) : null;
}
function Billing() {
  const params = new URLSearchParams(location.search);
  const filter = ["1", "2"].includes(params.get("filter") ?? "")
    ? Number(params.get("filter"))
    : 0;
  const rows = s.deals.filter(isCurrentContract);
  if (params.has("age")) {
    const band = parseBand(params.get("age"));
    const who = params.get("client");
    const client =
      who !== null && /^[0-3]$/.test(who) ? Number(who) : undefined;
    if (id) {
      const deal = rows.find((x) => x.id === id);
      return (
        <div className="narrow ageLedger">
          <Back
            text={t("العودة لأعمار المستحقات", "Back to aging")}
            url={ageUrl(
              filter,
              band,
              client,
              undefined,
              params.get("expanded") === "1",
            )}
          />
          {deal ? <AccountPanel d={deal} key={deal.id} /> : <Empty />}
        </div>
      );
    }
    return <AgeReview filter={filter} band={band} client={client} />;
  }
  const visible = rows.filter((d) => {
    const b = balance(d);
    return [true, b.late, b.remaining === 0][filter];
  });
  const current = visible.find((d) => d.id === id) || (!id ? visible[0] : null);
  return (
    <>
      <div className="heading">
        <div>
          <small className="line">
            <Wallet />
            {t("سجل تجريبي بلا تحويلات مالية", "Demo ledger · no money moves")}
          </small>
          <h1>{t("المستحقات", "Receivables")}</h1>
        </div>
        <button
          className="primary agingLink"
          onClick={() => go(ageUrl(filter, "late"))}
        >
          <ChartNoAxesCombined />
          {t("أعمار المستحقات", "Receivables aging")}
        </button>
      </div>
      <div className="ledger">
        <section className="box ledgerList">
          <div className="tabs">
            {[
              t("الكل", "All"),
              t("متأخر", "Overdue"),
              t("مسدّد", "Settled"),
            ].map((n, i) => (
              <button
                className={filter === i ? "active" : ""}
                aria-pressed={filter === i}
                key={n}
                onClick={() => go("/billing?filter=" + i)}
              >
                {n}
              </button>
            ))}
          </div>
          {!visible.length && <Empty />}
          {visible.map((d) => (
            <button
              key={d.id}
              className={"wide " + (d === current ? "selected" : "")}
              aria-pressed={d === current}
              onClick={() => go("/billing/" + d.id + "?filter=" + filter)}
            >
              <Mark i={d.client} />
              <div className="grow">
                {l(d.name)}
                <small>{l(clients[d.client])}</small>
              </div>
              <div>
                <bdi>{money(balance(d).remaining)}</bdi>
                <small>
                  {balance(d).late
                    ? t("فات الموعد", "Overdue")
                    : balance(d).remaining
                      ? t("متبقي", "Remaining")
                      : t("مسدّد", "Settled")}
                </small>
              </div>
            </button>
          ))}
        </section>
        {current ? <AccountPanel d={current} key={current.id} /> : <Empty />}
      </div>
    </>
  );
}
function AccountPanel({ d }: { d: Deal }) {
  const a = d.account,
    b = balance(d);
  const [mode, show] = state(""),
    [ref, reference] = state(""),
    [amount, enter] = state(""),
    [reason, explain] = state(""),
    [due, schedule] = state(a?.due || day(14)),
    [rev, expected] = state(-1),
    [problem, fail] = state(false);
  function start(kind: string, r = "") {
    reference(r);
    enter("");
    explain("");
    schedule(a?.due || day(14));
    expected(a?.revision ?? -1);
    fail(false);
    show(kind);
  }
  const norm = ref.trim().toUpperCase(),
    sum = parseMoney(amount);
  const bad =
    problem || rev !== (a?.revision ?? -1)
      ? t(
          "تغيّر السجل أو تعذّر الحفظ. أغلق النافذة وأعد المحاولة.",
          "Record changed or could not save. Reopen to retry.",
        )
      : mode === "post"
        ? a?.entries.some((x) => x.ref === norm)
          ? t("المرجع مستخدم بالفعل", "Reference already used")
          : ref && !validRef(norm)
            ? t(
                "استخدم 3 إلى 32 حرفًا إنجليزيًا أو رقمًا أو شرطة",
                "Use 3–32 Latin letters, numbers or hyphens",
              )
            : amount && !sum
              ? t(
                  "أدخل مبلغًا موجبًا بمنزلتين عشريتين كحد أقصى",
                  "Enter a positive amount with up to two decimals",
                )
              : sum > b.remaining
                ? t("المبلغ يتجاوز الرصيد المتبقي", "Amount exceeds balance")
                : ""
        : "";
  return (
    <section className="box pad ledgerPanel">
      <div className="between wrap">
        <div>
          <h2>{l(d.name)}</h2>
          <small>
            {l(clients[d.client])} · <bdi>Q-{d.id}</bdi>
          </small>
        </div>
        <button className="link" onClick={() => go("/projects/" + d.id)}>
          <FolderKanban />
          {t("فتح المشروع", "Open project")}
        </button>
      </div>
      <Summary data={b} />
      <div className="actions">
        {b.remaining > 0 && (
          <>
            {a && (
              <button className="primary" onClick={() => start("post")}>
                <Plus />
                {t("تسجيل دفعة", "Record payment")}
              </button>
            )}
            <button className="outline" onClick={() => start("due")}>
              <CalendarDays />
              {a
                ? t("تعديل الموعد", "Change due date")
                : t("تحديد الموعد", "Set due date")}
            </button>
          </>
        )}
        <PortalButton d={d} />
      </div>
      <h3>{t("حركة الحساب", "Ledger entries")}</h3>
      {!a?.entries.length && (
        <p>{t("لا توجد دفعات مسجلة", "No payments recorded")}</p>
      )}
      {a?.entries.map((x, i) => (
        <div className="entry" key={x.ref}>
          <div className="between wrap">
            <div className="paymentMeta">
              <strong><bdi>{money(x.amount)}</bdi></strong>
              <small>{date(day(0, x.time), true)}</small>
              <bdi dir="ltr">{x.ref}</bdi>
            </div>
            <div className="actions">
              <button
                className="link"
                onClick={() =>
                  go(
                    "/receipt/" +
                      d.id +
                      "?entry=" +
                      (i + 1) +
                      (location.search.includes("age=") || location.search.includes("filter=")
                        ? "&" + location.search.slice(1)
                        : ""),
                  )
                }
              >
                <Receipt />
                {t("الإيصال", "Receipt")}
              </button>
              {!x.voided && (
                <button className="red" onClick={() => start("void", x.ref)}>
                  <Undo2 />
                  {t("عكس القيد", "Reverse")}
                </button>
              )}
            </div>
          </div>
          {x.voided && (
            <p className="red">
              {t("عُكس القيد", "Reversed")} ·{" "}
              {date(day(0, x.voided.time), true)} · {x.voided.reason}
            </p>
          )}
        </div>
      ))}
      {mode && (
        <Dialog
          title={
            mode === "post"
              ? t("تسجيل دفعة تجريبية", "Record demo payment")
              : mode === "due"
                ? t("تاريخ الاستحقاق", "Due date")
                : t("عكس القيد", "Reverse entry")
          }
          close={() => show("")}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (bad) return;
              if (
                await change((data) =>
                  accountAction(
                    data,
                    d.id,
                    rev,
                    mode === "post"
                      ? { kind: "post", ref, amount: sum }
                      : mode === "due"
                        ? { kind: "due", date: due }
                        : { kind: "void", ref, reason },
                  ),
                )
              )
                show("");
              else fail(true);
            }}
          >
            <p>
              {t(
                "محاكاة فقط، لا تُدخل بيانات مالية حقيقية.",
                "Simulation only. Do not enter real financial data.",
              )}
            </p>
            {mode === "post" ? (
              <>
                <div className="between wrap paymentCurrent">
                  <span>{t("المتبقي", "Remaining")}</span>
                  <bdi>{money(b.remaining)}</bdi>
                </div>
                <label>
                  {t("المبلغ بالريال", "Amount in SAR")}
                  <input
                    required
                    dir="ltr"
                    inputMode="decimal"
                    value={amount}
                    onChange={(e) => enter(e.target.value)}
                  />
                </label>
                <label>
                  {t("مرجع تجريبي فريد", "Unique demo reference")}
                  <input
                    required
                    dir="ltr"
                    placeholder="DEMO-001"
                    maxLength={32}
                    value={ref}
                    onChange={(e) => reference(e.target.value)}
                  />
                </label>
                {sum > 0 && !bad && (
                  <p className="between wrap paymentResult">
                    <span>{t("المتبقي بعد التسجيل", "New balance")}</span>
                    <bdi>{money(b.remaining - sum)}</bdi>
                  </p>
                )}
              </>
            ) : mode === "due" ? (
              <label>
                {t("التاريخ", "Date")}
                <input
                  type="date"
                  required
                  value={due}
                  onChange={(e) => schedule(e.target.value)}
                />
              </label>
            ) : (
              <>
                <bdi>{ref}</bdi>
                <label>
                  {t("سبب العكس الداخلي", "Internal reversal reason")}
                  <textarea
                    value={reason}
                    maxLength={180}
                    required
                    onChange={(e) => explain(e.target.value)}
                  />
                </label>
              </>
            )}
            {bad && (
              <p role="alert" className="red">
                {bad}
              </p>
            )}
            <button
              className="primary"
              disabled={
                !!bad ||
                (mode === "post"
                  ? !sum || !validRef(norm)
                  : mode === "due"
                    ? !due || due === a?.due
                    : !reason.trim())
              }
            >
              {t("تأكيد التسجيل", "Confirm entry")}
            </button>
          </form>
        </Dialog>
      )}
    </section>
  );
}
function ReceiptPage({ d }: { d: Deal }) {
  const n = Number(new URLSearchParams(location.search).get("entry")),
    x = d.account?.entries[n - 1];
  return (
    <div className="narrow">
      <Back
        text={t("المستحقات", "Receivables")}
        url={"/billing/" + d.id + receiptAgingContext()}
      />
      {x ? (
        <>
          <article className="sheet box pad" tabIndex={-1}>
            <div className="between wrap">
              <bdi>
                <img className="paperMark" src="/brand/mark.svg" alt="" />{" "}
                FlowDesk · R-{d.id}-{n}
              </bdi>
              <span className="badge b1">
                {t("محاكاة محلية", "Local simulation")}
              </span>
            </div>
            <h1>{t("إيصال تجريبي", "Demo receipt")}</h1>
            {x.voided && (
              <h2 className="red">{t("قيد معكوس", "Reversed entry")}</h2>
            )}
            <p>
              {l(clients[d.client])} · {l(d.name)}
            </p>
            <p>{date(day(0, x.time), true)}</p>
            <h2 className="receiptAmount">
              <bdi>{money(x.amount)}</bdi>
            </h2>
            <p>
              {t(
                "مثال توضيحي فقط. لا يثبت دفعًا أو تحويلًا ماليًا.",
                "Illustrative only. This is not evidence of payment or transfer.",
              )}
            </p>
          </article>
          <div className="sticky actions">
            <Print />
          </div>
        </>
      ) : (
        <Empty />
      )}
    </div>
  );
}

function phaseText(status: ReviewPhase["status"]) {
  return {
    waiting: t("بانتظار السابقة", "Waiting"),
    working: t("قيد التنفيذ", "In progress"),
    ready: t("جاهزة للتسليم", "Ready to share"),
    pending: t("بانتظار المراجعة", "In review"),
    changes: t("تعديل مطلوب", "Changes requested"),
    approved: t("معتمدة", "Approved"),
  }[status];
}
function activePhase(rows: ReviewPhase[]) {
  return rows.find((a) => a.status !== "approved") ?? rows[rows.length - 1];
}
function reviewPath(guest: boolean, number?: number) {
  return (
    (guest ? "/portal/" : "/projects/") +
    id +
    (number === undefined ? "" : "?review=" + (number + 1))
  );
}
function PhaseBadge({ status }: { status: ReviewPhase["status"] }) {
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
function ReviewStrip({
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
function stamp(at: number | null) {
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
function ReviewPage({
  d,
  guest,
  index,
}: {
  d: Deal;
  guest: boolean;
  index: number;
}) {
  const model = portal(d)!;
  const rows = model.phases,
    a = rows[index] ?? activePhase(rows);
  const params = new URLSearchParams(location.search);
  const back = !guest && params.get("from")?.startsWith("/deliveries?") ? params.get("from") : null;
  const pin = params.get("version") ?? "";
  const [decision, act] = state<{
      key: string;
      version: number;
      kind: "approved" | "changes";
    } | null>(null);
  function choose(key: string) {
    if (key) params.set("version",key);
    else params.delete("version");
    history.replaceState(history.state,"",location.pathname+"?"+params);
    refresh();
  }
  const last = a.versions.at(-1),
    selected = a.versions.find((x) => x.key === pin) ?? last;
  const previous = selected ? a.versions[selected.version - 2] : undefined;
  if (params.has("version") && !a.versions.some(v=>v.key===params.get("version")))
    return <><Back url={back || reviewPath(guest)} text={t("رجوع","Back")}/><Empty/></>;
  const note = guest
    ? undefined
    : d.reviews?.find((r) => r.key === selected?.key)?.privateNote;
  const next = rows[a.number + 1],
    count = rows.filter((x) => x.status === "approved").length;
  const handle = (n: number) => go(reviewPath(guest, n) + (back ? "&from="+encodeURIComponent(back) : ""));
  const latestVisible = selected === last;
  const canPublish =
    !guest &&
    !actor &&
    latestVisible &&
    (a.status === "ready" || a.status === "changes");
  return (
    <>
      <div className="between wrap reviewNav">
        <Back
          url={back || reviewPath(guest)}
          text={
            back ? t("التسليمات","Deliveries") : guest
              ? t("ملخص المشروع", "Project overview")
              : t("مهام المشروع", "Project tasks")
          }
        />
        {!guest && !actor && (
          <button
            className="outline"
            onClick={() => go(reviewPath(true, a.number))}
          >
            <ExternalLink />
            {t("بوابة العميل", "Client portal")}
          </button>
        )}
      </div>
      <div className="reviewTitle">
        <div>
          <small>
            {l(clients[model.client])} · <bdi>Q-{d.id}</bdi>
          </small>
          <h1>{l(model.name)}</h1>
        </div>
        <div className="reviewCount">
          <span className="line">
            {model.done ? <ShieldCheck /> : <Layers />}
            {model.done
              ? t("تم الاستلام", "Delivery approved")
              : t("المراحل المعتمدة", "Approved phases")}
          </span>
          <strong dir="ltr">
            {count} / {rows.length}
          </strong>
        </div>
      </div>
      <div className="reviewLayout">
        <aside className="box phaseMenu">
          <h2>{t("مراحل التسليم", "Delivery phases")}</h2>
          {rows.map((r, i) => (
            <button
              className={r === a ? "selected" : ""}
              key={i}
              onClick={() => handle(i)}
              aria-current={r === a ? "step" : undefined}
            >
              <span className="ordinal">
                {r.status === "approved" ? <Check /> : i + 1}
              </span>
              <span className="grow">
                {l(r.title)}
                <small>
                  {phaseText(r.status)}{" "}
                  {r.versions.length > 0 && (
                    <>
                      {" "}
                      · <bdi>V{r.versions.length}</bdi>
                    </>
                  )}
                </small>
              </span>
              <PhaseArrow />
            </button>
          ))}
        </aside>
        <select
          className="phaseSelect"
          aria-label={t("مرحلة التسليم", "Review phase")}
          value={a.number}
          onChange={(e) => handle(+e.target.value)}
        >
          {rows.map((r, i) => (
            <option key={i} value={i}>
              {i + 1} · {l(r.title)} — {phaseText(r.status)}
            </option>
          ))}
        </select>
        <div className="reviewMain">
          {!guest && selected && <DeliveryTools key={selected.key} d={d} version={selected} />}
          <section className="box reviewCard">
            <div className="phaseTitle">
              <div className="between wrap">
                <span className="line">
                  <Layers />
                  {t("المرحلة", "Phase")} {a.number + 1}
                </span>
                <PhaseBadge status={a.status} />
              </div>
              <h2>{l(a.title)}</h2>
              <p>{l(a.output)}</p>
              <div className="line wrap phaseMeta">
                <span className="line">
                  <CheckCircle2 />
                  <bdi>
                    {a.complete}/{a.count}
                  </bdi>
                  {t("مهمة مكتملة", "tasks done")}
                </span>
                {a.due && (
                  <span className="line">
                    <CalendarDays />
                    {t("موعد الخطة", "Plan date")} {date(a.due)}
                  </span>
                )}
              </div>
            </div>
            <div className="reviewBody">
              {selected?.decision?.kind==="approved" && <button className="outline handoffLink"
                onClick={()=>go("/handoff/"+d.id+"?"+new URLSearchParams({key:selected.key,quote:String(selected.quote)}))}>
                <FileCheck2/>{t("محضر الاستلام","Handoff record")} · V{selected.version}
              </button>}
              {selected && (
                <>
                  <div className="between wrap">
                    <strong className="line">
                      <FileText />
                      {t("نسخة التسليم", "Submission")}{" "}
                      <bdi>V{selected.version}</bdi>
                    </strong>
                    {a.versions.length > 1 && (
                      <select
                        aria-label={t("النسخة المعروضة", "Displayed version")}
                        value={selected.key}
                        onChange={(e) => choose(e.target.value)}
                      >
                        {a.versions.map((v) => (
                          <option key={v.key} value={v.key}>
                            V{v.version} ·{" "}
                            {v === last
                              ? t("الحالية", "Current")
                              : t("سابقة", "Earlier")}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  {!latestVisible && (
                    <button className="link" onClick={() => choose("")}>
                      {t(
                        "نسخة سابقة للقراءة · افتح الأحدث",
                        "Read-only version · open latest",
                      )}
                    </button>
                  )}
                  <small>{stamp(selected.at)}</small>
                  <p className="submitted" dir="auto">
                    {selected.content}
                  </p>
                  {previous && (
                    <section className="delta">
                      <strong className="line">
                        <GitCompareArrows />
                        {t("ما تغيّر", "What changed")}{" "}
                        <bdi>
                          V{previous.version} → V{selected.version}
                        </bdi>
                      </strong>
                      <p dir="auto">{selected.changes}</p>
                      <details>
                        <summary>
                          {t("مقارنة النصّين", "Compare both texts")}
                        </summary>
                        <div className="compare">
                          {[previous, selected].map((r) => (
                            <div key={r.key}>
                              <bdi>V{r.version}</bdi>
                              <p dir="auto">{r.content}</p>
                            </div>
                          ))}
                        </div>
                      </details>
                    </section>
                  )}
                  {note && (
                    <div className="private">
                      <strong className="line">
                        <LockKeyhole />
                        {t("ملاحظة داخلية للفريق", "Private team note")}
                      </strong>
                      <p dir="auto">{note}</p>
                    </div>
                  )}
                  {selected.decision && (
                    <div className="responseBlock">
                      <strong className="line">
                        <MessageSquareText />
                        {phaseText(selected.decision.kind)} ·{" "}
                        <bdi>V{selected.version}</bdi>
                      </strong>
                      {selected.decision.comment && (
                        <p dir="auto">{selected.decision.comment}</p>
                      )}
                      <small>{stamp(selected.decision.at)}</small>
                    </div>
                  )}
                  {selected.at === null && model.response && (
                    <p>
                      {t("الرد السابق", "Earlier reply")} · {model.response}
                    </p>
                  )}
                </>
              )}
              {canPublish && (
                <VersionEditor
                  key={last?.key ?? "new"}
                  row={a}
                  after={() => choose("")}
                />
              )}
              {a.status === "pending" && guest && last && latestVisible && (
                <div className="actions reviewActions">
                  <button
                    className="primary"
                    onClick={() =>
                      act({
                        key: last.key,
                        version: last.version,
                        kind: "approved",
                      })
                    }
                  >
                    <Check />
                    {t("اعتماد النسخة", "Approve version")}
                  </button>
                  <button
                    className="outline"
                    onClick={() =>
                      act({
                        key: last.key,
                        version: last.version,
                        kind: "changes",
                      })
                    }
                  >
                    <MessageSquareText />
                    {t("طلب تعديلات", "Request changes")}
                  </button>
                </div>
              )}
              {a.status === "pending" && !guest && (
                <p className="notice">
                  {t(
                    "النسخة في بوابة العميل. سيظهر قراره هنا.",
                    "Waiting for the client's decision in the portal.",
                  )}
                </p>
              )}
              {a.status === "working" && (
                <p>
                  {t(
                    "تتاح المراجعة بعد إكمال مهام المرحلة.",
                    "Review opens once the phase tasks are complete.",
                  )}
                </p>
              )}
              {a.status === "ready" && !canPublish && (
                <p>
                  {t(
                    "اكتملت المهام، بانتظار نسخة الفريق.",
                    "Tasks finished. Waiting for the team's submission.",
                  )}
                </p>
              )}
              {a.status === "changes" && guest && latestVisible && (
                <p>
                  {t(
                    "سُجّل طلب التعديل. ستظهر النسخة الجديدة هنا.",
                    "Changes requested. The next version will appear here.",
                  )}
                </p>
              )}
              {a.status === "waiting" && (
                <button
                  className="link"
                  onClick={() => handle(activePhase(rows).number)}
                >
                  <LockKeyhole />
                  {t(
                    "بانتظار اعتماد المرحلة السابقة · افتح المرحلة الحالية",
                    "Prior approval needed · view current phase",
                  )}
                </button>
              )}
              {a.status === "approved" && next && (
                <button className="primary" onClick={() => handle(next.number)}>
                  {t("المرحلة التالية", "Next phase")}
                  <PhaseArrow />
                </button>
              )}
            </div>
          </section>
          {!!a.versions.length && (
            <section className="box timeline">
              <h3 className="line">
                <History />
                {t("سجل المراجعة", "Review timeline")}
              </h3>
              {[...a.versions].reverse().map((r) => (
                <div className="timelineGroup" key={r.key}>
                  {r.decision && (
                    <div className="timelineRow">
                      <span className="dot" />
                      <div>
                        <b>
                          {phaseText(r.decision.kind)} · <bdi>V{r.version}</bdi>
                        </b>
                        {r.decision.comment && (
                          <p dir="auto">{r.decision.comment}</p>
                        )}
                      </div>
                      <time>{stamp(r.decision.at)}</time>
                    </div>
                  )}
                  <div className="timelineRow">
                    <span className="dot" />
                    <div>
                      <button
                        className="link"
                        onClick={() => {
                          choose(r.key);
                          document
                            .querySelector(".reviewCard")
                            ?.scrollIntoView();
                        }}
                      >
                        {t("عرض النسخة", "View version")}{" "}
                        <bdi>V{r.version}</bdi>
                      </button>
                      {r.changes && <p dir="auto">{r.changes}</p>}
                    </div>
                    <time>{stamp(r.at)}</time>
                  </div>
                </div>
              ))}
            </section>
          )}
        </div>
      </div>
      {decision && (
        <DecisionDialog row={a} target={decision} close={() => act(null)} />
      )}
    </>
  );
}
function VersionEditor({
  row,
  after,
}: {
  row: ReviewPhase;
  after: () => void;
}) {
  const previous = row.versions.at(-1);
  const [content, set] = state(previous?.content ?? ""),
    [changes, describe] = state(""),
    [privateNote, note] = state(""),
    [error, fail] = state(false),
    [busy, lock] = state(false);
  const valid =
    content.trim() &&
    (!previous ||
      (changes.trim() && content.trim() !== previous.content.trim()));
  return (
    <form
      className="versionEditor"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!valid || busy) return;
        lock(true);
        const ok = await change((data) =>
          publishVersion(data, id, row.number, previous?.key ?? null, {
            content,
            changes,
            privateNote,
          }),
        );
        if (ok) after();
        else {
          fail(true);
          lock(false);
        }
      }}
    >
      <strong>
        {t("تجهيز نسخة", "Prepare submission")}{" "}
        <bdi>V{row.versions.length + 1}</bdi>
      </strong>
      <label>
        {t("محتوى التسليم للعميل", "Client delivery text")}
        <textarea
          required
          dir="auto"
          rows={4}
          maxLength={3000}
          value={content}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {previous && (
        <label>
          {t("ما تغيّر عن النسخة السابقة", "Changes since last version")}
          <textarea
            dir="auto"
            required
            maxLength={600}
            value={changes}
            onChange={(e) => describe(e.target.value)}
          />
        </label>
      )}
      <label className="private">
        <span className="line">
          <LockKeyhole />
          {t("ملاحظة داخلية للفريق", "Private team note")}
        </span>
        <textarea
          dir="auto"
          maxLength={1000}
          value={privateNote}
          onChange={(e) => note(e.target.value)}
        />
      </label>
      {previous && !valid && (
        <small>
          {t(
            "عدّل محتوى التسليم واكتب ملخص التغيير.",
            "Revise the delivery text and summarise the change.",
          )}
        </small>
      )}
      {error && (
        <p role="alert">
          {t(
            "تعذر الحفظ. تحقق من أحدث نسخة.",
            "Could not save. Check the latest version.",
          )}
        </p>
      )}
      <button className="primary" disabled={!valid || busy}>
        <Send />
        {t("إتاحة للمراجعة", "Share in portal")}
      </button>
    </form>
  );
}
function DecisionDialog({
  row,
  target,
  close,
}: {
  row: ReviewPhase;
  target: { key: string; version: number; kind: "approved" | "changes" };
  close: () => void;
}) {
  const [comment, set] = state(""),
    [error, fail] = state(false),
    [busy, lock] = state(false);
  const approve = target.kind === "approved",
    outdated =
      error ||
      row.status !== "pending" ||
      row.versions.at(-1)?.key !== target.key;
  return (
    <Dialog
      close={close}
      title={
        approve
          ? t("تأكيد اعتماد النسخة", "Confirm version approval")
          : t("طلب تعديلات", "Request changes")
      }
    >
      <p>
        <b>
          {l(row.title)} · <bdi>V{target.version}</bdi>
        </b>
      </p>
      {outdated ? (
        <p className="notice" role="alert">
          {t(
            "تغيّرت حالة النسخة. أغلق النافذة وراجع آخر قرار.",
            "This version changed. Close and review the latest decision.",
          )}
        </p>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy || outdated) return;
            lock(true);
            if (
              await change((data) =>
                reviewVersion(
                  data,
                  id,
                  row.number,
                  target.key,
                  target.kind,
                  comment,
                ),
              )
            )
              close();
            else {
              lock(false);
              fail(true);
            }
          }}
        >
          <label>
            {approve
              ? t("تعليق اختياري", "Optional comment")
              : t("التعديلات المطلوبة", "Requested changes")}
            <textarea
              dir="auto"
              rows={4}
              required={!approve}
              maxLength={1000}
              value={comment}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <button
            className="primary"
            disabled={busy || (!approve && !comment.trim())}
          >
            {approve
              ? t("تأكيد الاعتماد", "Confirm approval")
              : t("تأكيد طلب التعديل", "Confirm changes")}
          </button>
        </form>
      )}
    </Dialog>
  );
}

function WorkLink({ anchor = planningStart() }: { anchor?: string }) {
  return (
    <button className="primary" onClick={() => go("/workload?date=" + anchor)}>
      <UsersRound />
      {t("عبء الفريق", "Workload")}
    </button>
  );
}
type Bucket = ReturnType<typeof cell>;
const hr = (n: number) => n + t(" س", "h");
function description(c: Bucket) {
  const extra = c.unknown
    ? " · " + c.unknown + t(" بلا تقدير", " unrated")
    : "";
  return (
    (c.free < 0
      ? hr(-c.free) + t(" زيادة", " over")
      : !c.capacity
        ? t("غير متاح", "Day off")
        : c.unknown
          ? t("تقدير ناقص", "Incomplete")
          : c.free
            ? hr(c.free) + t(" شاغرة", " free")
            : t("مكتمل", "Full")) + (c.free < 0 || !c.capacity ? extra : "")
  );
}
function Workload() {
  const given = new URLSearchParams(location.search).get("date") || "";
  const [cursor, focus] = state(
    /^20\d\d-\d\d-\d\d$/.test(given) && Number.isFinite(Date.parse(given))
      ? given
      : planningStart(),
  );
  const params = new URLSearchParams(location.search);
  const ref = !actor
    ? s.deals.find((d) => d.id === Number(params.get("project")))
    : undefined;
  const selected = ref?.amendments?.find(
    (x) => x.number === Number(params.get("amendment")),
  );
  const [opened, open] = state<{ data: Data; p: Place } | null>(null),
    [undo, remember] = state<Restore | null>(null),
    [failed, fail] = state(false);
  const week = period(cursor, true),
    all = jobs(s);
  const rows = people.map((name, owner) => ({
    name,
    owner,
    days: week.map((date) => cell(s, { owner, date }, all)),
  }));
  const cells = rows.flatMap((r) => r.days);
  const over = cells
      .filter((c) => c.free < 0)
      .sort((a, b) => a.date.localeCompare(b.date)),
    unknown = cells.reduce((n, c) => n + c.unknown, 0);
  const sum = (a: Bucket[], key: "capacity" | "used") =>
    a.reduce((v, c) => v + c[key], 0);
  const show = (p: Place) => open({ data: s, p });
  function followShift(date: string) {
    const url = new URL(location.href);
    if (url.searchParams.has("date")) {
      url.searchParams.set("date", date);
      history.replaceState(history.state, "", url);
    }
    focus(date);
  }
  const prev = () => focus(plus(cursor, -7)),
    next = () => focus(plus(cursor, 7));
  return (
    <section className="loads">
      <Back
        url={"/calendar?date=" + cursor}
        text={t("تقويم الفريق", "Team calendar")}
      />
      <TimeLink />
      <div className="between wrap loadTitle">
        <div>
          <h1>{t("عبء الفريق", "Team workload")}</h1>
          <small>
            {t(
              "تخطيط داخلي · مواعيد العميل ثابتة",
              "Internal planning · Client deadlines stay unchanged",
            )}
          </small>
        </div>
        <div className="line weekPick">
          <button
            onClick={prev}
            aria-label={t("الأسبوع السابق", "Previous week")}
          >
            {en ? <ChevronLeft /> : <ChevronRight />}
          </button>
          <b>
            {date(week[0])} – {date(week[6])} · {week[0].slice(0, 4)}
          </b>
          <button onClick={next} aria-label={t("الأسبوع التالي", "Next week")}>
            {en ? <ChevronRight /> : <ChevronLeft />}
          </button>
          <button className="outline" onClick={() => focus(day())}>
            {t("اليوم", "Today")}
          </button>
        </div>
      </div>
      {ref && selected && (
        <div className="loadUndo between wrap linkedWeek">
          <b>
            {l(ref.name)} · {t("ملحق ", "Amendment ")}
            {selected.number} · {selected.output}
          </b>
          <button
            className="outline"
            onClick={() =>
              go("/projects/" + ref.id + "?scope=" + selected.request)
            }
          >
            {t("العودة للملحق", "Back to amendment")}
          </button>
        </div>
      )}
      <div className="loadStats">
        <span>
          <Clock3 />
          {t("المخطط", "Planned")} <b>{hr(sum(cells, "used"))}</b>
        </span>
        <span>
          <UsersRound />
          {t("السعة", "Capacity")} <b>{hr(sum(cells, "capacity"))}</b>
        </span>
        <span className={over.length ? "red" : ""}>
          <CircleAlert />
          {t("فوق السعة", "Over capacity")} <b>{over.length}</b>
        </span>
        {!!unknown && (
          <span>
            {t("بلا تقدير", "Unestimated")} <b>{unknown}</b>
          </span>
        )}
      </div>
      {undo && (
        <div className="loadUndo between wrap" role="status">
          <span>
            {failed
              ? t(
                  "تغيرت الخطة وتعذّر التراجع",
                  "Plan changed. Undo unavailable.",
                )
              : t("حُفظ التعديل في خطة الفريق", "Team plan updated")}
          </span>
          <button
            className="outline"
            disabled={failed}
            onClick={async () => {
              if (await change((data) => revert(data, actor, undo))) {
                if (undo.source) followShift(undo.source);
                remember(null);
              } else fail(true);
            }}
          >
            <Undo2 />
            {t("تراجع", "Undo")}
          </button>
        </div>
      )}
      <div className="matrix">
        <strong className="axis">
          {t("الساعات / السعة", "Hours / capacity")}
        </strong>
        {week.map((v, i) => (
          <div
            className="dayLabel"
            key={v}
            style={{ "--n": i + 2 } as React.CSSProperties}
          >
            <b>
              {new Date(v).toLocaleDateString(locale(), { weekday: "short" })}
            </b>
            <small>{date(v)}</small>
          </div>
        ))}
        {rows.map((r) => (
          <React.Fragment key={r.owner}>
            <div
              className="memberLabel"
              style={{ "--m": r.owner + 2 } as React.CSSProperties}
            >
              <Avatar i={r.owner} />
              <div>
                <b>{l(r.name)}</b>
                <small dir="ltr">
                  {sum(r.days, "used")} / {hr(sum(r.days, "capacity"))}
                </small>
              </div>
            </div>
            {r.days.map((c, i) => (
              <button
                className={
                  "loadCell " +
                  (ref &&
                  selected &&
                  c.items.some(
                    (j) =>
                      j.key.startsWith(ref.id + "-") &&
                      j.task.amendment === selected.number,
                  )
                    ? "linkedCell "
                    : "") +
                  (c.free < 0
                    ? "excess"
                    : !c.capacity
                      ? "off"
                      : c.unknown
                        ? "uncertain"
                        : c.used
                          ? "booked"
                          : "")
                }
                key={c.date}
                data-cell={r.owner + "-" + i}
                style={
                  { "--n": i + 2, "--m": r.owner + 2 } as React.CSSProperties
                }
                aria-label={[
                  l(r.name),
                  date(c.date, true),
                  hr(c.used) + " / " + hr(c.capacity),
                  description(c),
                ].join(" · ")}
                onClick={() => show(c)}
              >
                <b dir="ltr">
                  {c.used} / {hr(c.capacity)}
                </b>
                <i>
                  <span
                    style={{
                      width:
                        (c.capacity
                          ? Math.min(100, (100 * c.used) / c.capacity)
                          : c.used
                            ? 100
                            : 0) + "%",
                    }}
                  />
                </i>
                <small>{description(c)}</small>
              </button>
            ))}
          </React.Fragment>
        ))}
      </div>
      <p className="hint">
        {actor
          ? t(
              "للعرض فقط. يدير المدير خطة الفريق.",
              "Read only. Managers can edit this plan.",
            )
          : t(
              "افتح أي خلية لمراجعة المهام أو تغيير التوافر. تُحسب المهام المفتوحة المقدّرة فقط.",
              "Open a cell to review tasks or edit availability. Totals include estimated open tasks only.",
            )}
      </p>
      {!!over.length && (
        <section className="box alerts">
          <h2 className="line">
            <Activity />
            {t("أيام تحتاج إلى توزيع", "Days to rebalance")}
          </h2>
          {over.map((c) => (
            <button key={c.owner + c.date} onClick={() => show(c)}>
              <Avatar i={c.owner} />
              <strong>{l(people[c.owner])}</strong>
              <span>{date(c.date)}</span>
              <span className="grow" />
              <b className="red">{description(c)}</b>
              {en ? <ChevronRight /> : <ChevronLeft />}
            </button>
          ))}
        </section>
      )}
      {opened && (
        <LoadDetails
          {...opened}
          close={() => open(null)}
          saved={(u, v) => {
            fail(false);
            remember(u);
            open(null);
            if (u.source) followShift(v);
            else focus(v);
          }}
        />
      )}
    </section>
  );
}
function LoadDetails({
  data,
  p,
  close,
  saved,
}: {
  data: Data;
  p: Place;
  close: () => void;
  saved: (u: Restore, v: string) => void;
}) {
  const c = cell(data, p),
    [job, pick] = state<Job>(),
    [target, setTarget] = state(p),
    [error, setError] = state(false);
  const [editing, editHours] = state(""),
    [amount, amountTo] = state("");
  const [pending, busy] = state(false);
  const [reviewing, review] = state(false);
  const [skip, setSkip] = state<string[]>([]);
  const stale = planStamp(s) !== planStamp(data);
  async function store(command: Change) {
    busy(true);
    let undo: Restore;
    if (
      await change((x) => {
        undo = commit(x, actor, planStamp(data), command);
      })
    )
      saved(
        undo!,
        command.kind === "move" || command.kind === "portion"
          ? command.date
          : p.date,
      );
    else {
      busy(false);
      setError(true);
    }
  }
  const reasons = {
    locked: t("مهمة مغلقة أو مثبتة", "Closed or pinned"),
    estimate: t("أضف تقديرًا أولًا", "Estimate first"),
    deadline: t(
      "اختر يومًا لا يتجاوز الاستحقاق",
      "Choose a date by the deadline",
    ),
    same: t("غيّر اليوم أو المسؤول", "Change the date or owner"),
    dependency: t("يتعارض اليوم مع ترتيب المهام", "Task dependency conflict"),
    off: t("لا توافر في هذا اليوم", "No availability on this day"),
    unknown: t(
      "أكمل التقديرات في اليوم المقترح",
      "Estimate the destination tasks first",
    ),
    full: t("الساعات المتاحة لا تكفي", "Not enough capacity"),
  };
  if (reviewing && !actor)
    return (
      <DayReview
        skip={skip}
        setSkip={setSkip}
        data={data}
        place={p}
        hours={+amount}
        pending={pending}
        stale={stale || error}
        close={close}
        back={() => review(false)}
        save={store}
      />
    );
  if (job?.task.parts)
    return (
      <ShiftEditor
        data={data}
        job={job}
        from={p.date}
        blocked={stale || error}
        pending={pending}
        close={close}
        cancel={() => pick(undefined)}
        save={store}
        reasons={reasons}
      />
    );
  const reason = job && obstacle(data, job, target),
    to = cell(data, target);
  function hoursForm(j?: Job) {
    const key = j?.key ?? "capacity",
      value = j ? j.task.hours : c.capacity;
    const label = j
      ? t("التقدير بالساعات", "Estimated hours")
      : t("التوافر بالساعات", "Available hours");
    return editing === key ? (
      <form
        className="hoursForm"
        onSubmit={(e) => {
          e.preventDefault();
          store(
            j
              ? { kind: "estimate", key, hours: +amount }
              : {
                  kind: "capacity",
                  owner: p.owner,
                  date: p.date,
                  hours: +amount,
                },
          );
        }}
      >
        <label>
          {label}
          <input
            type="number"
            min={j?.task ? 0.25 : 0}
            max="24"
            required
            step=".25"
            value={amount}
            onChange={(e) => amountTo(e.target.value)}
          />
        </label>
        <button className="outline" disabled={pending || stale}>
          {t("حفظ", "Save")}
        </button>
        {!j && (
          <div className="reviewEntry">
            {amount !== "" &&
              +amount >= 0 &&
              +amount <= 24 &&
              Number.isInteger(+amount * 4) && (
                <small aria-live="polite">
                  {t("بعد الحفظ دون نقل", "If saved without moves")} ·{" "}
                  <b dir="ltr">
                    {c.used} / {hr(+amount)}
                  </b>{" "}
                  ·{" "}
                  {description({
                    ...c,
                    capacity: +amount,
                    free: +amount - c.used,
                  })}
                </small>
              )}
            <div className="between wrap">
              <button
                type="button"
                className="link"
                disabled={stale || pending}
                onClick={() => amountTo("0")}
              >
                {t("تسجيل غياب", "Set day off")}
              </button>
              <button
                type="button"
                className="primary"
                disabled={
                  stale ||
                  pending ||
                  !amount ||
                  +amount < 0 ||
                  +amount > 24 ||
                  !Number.isInteger(+amount * 4)
                }
                onClick={() => review(true)}
              >
                <GitCompareArrows />
                {t("مراجعة الحمل", "Review load")}
              </button>
            </div>
          </div>
        )}
      </form>
    ) : (
      <button
        className="link"
        onClick={() => {
          editHours(key);
          amountTo(String(value ?? ""));
        }}
      >
        <PenLine />
        {j
          ? t("تعديل التقدير", "Edit estimate")
          : t("تعديل التوافر", "Edit availability")}
      </button>
    );
  }
  return (
    <Dialog
      title={
        job ? t("إعادة توزيع المهمة", "Rebalance task") : l(people[c.owner])
      }
      close={close}
    >
      <div className="loadDetail">
        {(stale || error) && (
          <p className="red" role="alert">
            {t(
              "تعذّر الحفظ. أغلق النافذة وافتح اليوم مجددًا لمراجعة أحدث خطة.",
              "Cannot save. Reopen the day to review the latest plan.",
            )}
          </p>
        )}
        {!job ? (
          <>
            <div className="loadSummary">
              <strong>{date(c.date, true)}</strong>
              <div className="between">
                <b dir="ltr">
                  {c.used} / {hr(c.capacity)}
                </b>
                <b className={c.free < 0 ? "red" : ""}>{description(c)}</b>
              </div>
              {!actor && hoursForm()}
            </div>
            {!c.items.length && (
              <p>
                {t(
                  "لا توجد مهام لهذا اليوم.",
                  "No tasks scheduled for this day.",
                )}
              </p>
            )}
            {c.items.map((j) => (
              <article key={j.key}>
                <small>
                  {l(j.project)} · {t("استحقاق", "Due")} {date(j.task.due)}
                </small>
                <div className="between">
                  <strong>{l(j.task.title)}</strong>
                  <b>
                    {j.task.hours
                      ? hr(portionHours(j.task, c.date)!)
                      : t("بلا تقدير", "Unestimated")}
                  </b>
                </div>
                {j.task.parts ? (
                  <div className="partTrail">
                    <small>
                      {t("مهمة واحدة", "One task")} · {hr(j.task.hours!)} ·{" "}
                      {j.closed
                        ? t("مغلقة", "Closed")
                        : j.task.parts.length === 1
                          ? t("مدمجة", "Merged")
                          : t("موزعة", "Split")}
                    </small>
                    {j.task.parts.map((x) => (
                      <div
                        key={x.date}
                        className={x.date === c.date ? "currentPart" : ""}
                      >
                        {date(x.date)} · {hr(x.hours)}
                      </div>
                    ))}
                    <div className="between wrap">
                      <TimeLink taskKey={j.key} />
                      {!actor && !j.closed && !j.task.fixed && (
                        <button className="primary" onClick={() => pick(j)}>
                          <GitCompareArrows />
                          {t("نقل ساعات", "Move hours")}
                        </button>
                      )}
                    </div>
                  </div>
                ) : j.closed || j.task.fixed ? (
                  <span className="line">
                    <LockKeyhole />
                    {j.closed ? t("مغلقة", "Closed") : t("مثبتة", "Pinned")}
                  </span>
                ) : (
                  !actor && (
                    <div className="between wrap">
                      {hoursForm(j)}
                      {j.task.hours && (
                        <button
                          className="outline"
                          data-plan={j.key}
                          onClick={() => {
                            pick(j);
                            setTarget(suggest(data, j) ?? p);
                          }}
                        >
                          <GitCompareArrows />
                          {t("اقتراح نقل", "Plan move")}
                        </button>
                      )}
                    </div>
                  )
                )}
              </article>
            ))}
          </>
        ) : (
          <>
            <div className="loadSummary">
              <small>
                {l(job.project)} · {t("استحقاق", "Due")} {date(job.task.due)}
              </small>
              <div className="between">
                <strong>{l(job.task.title)}</strong>
                <b>{hr(job.task.hours!)}</b>
              </div>
            </div>
            <div className="moveFields">
              <label>
                {t("المسؤول المقترح", "Proposed owner")}
                <select
                  value={target.owner}
                  onChange={(e) =>
                    setTarget({ ...target, owner: +e.target.value })
                  }
                >
                  <Options items={people} />
                </select>
              </label>
              <label>
                {t("يوم العمل", "Work date")}
                <input
                  type="date"
                  max={job.task.due}
                  value={target.date}
                  onChange={(e) =>
                    setTarget({ ...target, date: e.target.value })
                  }
                />
              </label>
            </div>
            <div aria-live="polite">
              {reason ? (
                <p role="alert" className="red">
                  {reasons[reason]}
                </p>
              ) : (
                <div className="impact">
                  <small>{t("أثر النقل", "Impact")} </small>
                  <small>{t("قبل", "Before")}</small>
                  <small>{t("بعد", "After")}</small>
                  {[c, to].map((a, i) => (
                    <React.Fragment key={i}>
                      <div>
                        <b>{l(people[a.owner])}</b>
                        <small>{date(a.date)}</small>
                      </div>
                      <span dir="ltr">
                        {a.used} / {hr(a.capacity)}
                      </span>
                      <b dir="ltr">
                        {a.used + (i ? 1 : -1) * job.task.hours!} /{" "}
                        {hr(a.capacity)}
                      </b>
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>
            <small>
              {t(
                "يتغير توزيع العمل الداخلي فقط. يبقى موعد العميل كما هو.",
                "Only the internal plan changes. Client deadlines stay the same.",
              )}
            </small>
            <div className="between">
              <button onClick={() => pick(undefined)}>
                {t("رجوع", "Back")}
              </button>
              <button
                className="primary"
                disabled={!!reason || pending || stale}
                onClick={() =>
                  store({
                    kind: "move",
                    key: job.key,
                    owner: target.owner,
                    date: target.date,
                  })
                }
              >
                <Check />
                {t("تأكيد النقل", "Confirm move")}
              </button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}

function DayReview({
  data,
  place,
  hours,
  pending,
  stale,
  close,
  back,
  save,
  skip,
  setSkip,
}: {
  skip: string[];
  setSkip: (keys: string[]) => void;
  data: Data;
  place: Place;
  hours: number;
  pending: boolean;
  stale: boolean;
  close: () => void;
  back: () => void;
  save: (c: Change) => void;
}) {
  const { owner, date: from } = place;
  const base = { owner, date: from, hours };
  const r = reviewDay(data, base, skip);
  const reasons: Record<string, string> = {
    pinned: t("مثبتة", "Pinned"),
    single: t("غير مقسمة · تُنقل يدويًا", "Unsplit · move manually"),
    unknown: t("بلا تقدير", "Unestimated"),
    skipped: t("مستبعدة من النقل", "Excluded"),
    window: t(
      "لا يوم آخر ضمن التبعيات والموعد",
      "No other day within dependencies and deadline",
    ),
    space: t("السعة المتاحة لا تكفي", "No more room before delivery"),
    unrated: t("بعض الأيام بلا تقديرات مكتملة", "Some days lack estimates"),
  };
  return (
    <Dialog title={t("مراجعة الحمل", "Review load")} close={close}>
      <div className="relief">
        <div className="between wrap">
          <strong>{l(people[owner])}</strong>
          <span>{date(from, true)}</span>
        </div>
        <section className="reliefSummary" aria-live="polite">
          <div>
            {[
              t("الآن", "Current"),
              t("تعديل السعة", "Capacity only"),
              t("بعد النقل", "With moves"),
            ].map((label, i) => (
              <span key={i}>
                {label}
                <b dir="ltr">
                  {i === 2 ? r.after : r.before} / {hr(i ? hours : r.capacity)}
                </b>
              </span>
            ))}
          </div>
          <div className={r.ok ? "reliefOk" : "reliefGap"}>
            {r.gap > 0 ? (
              <strong>
                {hr(r.gap)} {t("فوق السعة", "over capacity")}
              </strong>
            ) : r.ok ? (
              <strong>
                <Check />
                {t("ضمن السعة", "Within capacity")}
              </strong>
            ) : null}
            {!!r.unknown && (
              <strong>
                {t("تقديرات ناقصة", "Missing estimates")} · {r.unknown}
              </strong>
            )}
            <span>
              {t("النقل", "Moving")} · {hr(r.before - r.after)}
            </span>
          </div>
        </section>
        {stale && (
          <p className="red" role="alert">
            {t(
              "تغيّرت الخطة أو تعذّر الحفظ. أغلق النافذة وأعد فتح اليوم.",
              "Plan changed or save failed. Close and reopen this day.",
            )}
          </p>
        )}
        {!r.rows.length ? (
          <p>{t("لا عمل مفتوح لهذا اليوم", "No open work on this day")}</p>
        ) : (
          <>
            <small>
              {t(
                "اختر المهام. نبدأ بأضيق فترة ونفحص آخر 31 يومًا منها.",
                "Select tasks. Shortest windows first, up to 31 days each.",
              )}
            </small>
            <div className="reliefList">
              {r.rows.map((row) => (
                <article key={row.key}>
                  <label className={row.blocked ? "lockedRow" : ""}>
                    {!row.blocked && (
                      <input
                        type="checkbox"
                        aria-label={l(row.title)}
                        checked={!skip.includes(row.key)}
                        onChange={(e) =>
                          setSkip(
                            e.target.checked
                              ? skip.filter((k) => k !== row.key)
                              : [...skip, row.key],
                          )
                        }
                      />
                    )}
                    <span>
                      <small>{l(row.project)}</small>
                      <strong>{l(row.title)}</strong>
                    </span>
                    <b>{row.amount ? hr(row.amount) : "—"}</b>
                  </label>
                  {row.trips.map((x) => (
                    <div className="reliefTrip" key={x.date}>
                      <b>
                        {date(x.date)} · +{hr(x.hours)}
                      </b>
                      <span>
                        {t("الحمل", "Load")}{" "}
                        <bdi dir="ltr">
                          {x.used} → {x.used + x.hours} / {hr(x.capacity)}
                        </bdi>
                      </span>
                    </div>
                  ))}
                  {row.reason ? (
                    <small className="reliefReason">
                      {reasons[row.reason]}
                      {row.amount && row.moved
                        ? " · " +
                          t("يبقى ", "Left ") +
                          hr(row.amount - row.moved)
                        : ""}
                    </small>
                  ) : !row.moved ? (
                    <small>{t("تبقى في يومها", "Stays on this day")}</small>
                  ) : null}
                </article>
              ))}
            </div>
          </>
        )}
        <small>
          {t(
            "موعد العميل والوقت المسجّل ثابتان.",
            "Deadlines and time logs stay unchanged.",
          )}
        </small>
        <div className="between wrap reliefActions">
          <button disabled={pending} onClick={back}>
            {t("رجوع", "Back")}
          </button>
          <button
            className="outline"
            disabled={stale || pending}
            onClick={() => save({ kind: "capacity", ...base })}
          >
            {t("السعة فقط", "Save capacity only")}
          </button>
          <button
            className="primary"
            disabled={stale || pending || !r.moves.length}
            onClick={() =>
              save({ kind: "relief", ...base, skip, moves: r.moves })
            }
          >
            <Check />
            {t("حفظ ونقل ", "Save & move ")}
            {hr(r.before - r.after)}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
function ShiftEditor({
  data,
  job,
  from,
  blocked,
  pending,
  close,
  cancel,
  save,
  reasons,
}: {
  data: Data;
  job: Job;
  from: string;
  blocked: boolean;
  pending: boolean;
  close: () => void;
  cancel: () => void;
  save: (c: Shift) => void;
  reasons: Record<string, string>;
}) {
  const a = job.task,
    source = portionHours(a, from)!,
    { start, end } = shiftBounds(job);
  const [amount, setAmount] = state(String(source));
  const [dest, setDest] = state(
    () => suggestShift(data, job, from, source) ?? (from === end ? start : end),
  );
  const hours = Number(amount),
    command: Shift = { kind: "portion", from, key: job.key, date: dest, hours };
  const result = previewShift(data, job, command);
  const candidate =
    result.error && result.error !== "amount"
      ? suggestShift(data, job, from, hours)
      : undefined;
  const current = cell(data, { owner: a.owner, date: from });
  const target = cell(data, { owner: a.owner, date: dest });
  const merged = portionHours(a, dest);
  const warning = blocked
    ? t(
        "تغيّرت الخطة أو تعذّر الحفظ. أغلق النافذة وافتح اليوم مجددًا.",
        "Plan changed or save failed. Close and reopen this day.",
      )
    : result.error === "amount"
      ? t("اختر ربع ساعة أو مضاعفاته حتى ", "Use quarter hours up to ") +
        hr(source)
      : result.error === "same"
        ? t("اختر يومًا آخر", "Choose a different day")
        : result.error === "deadline"
          ? t(
              "اختر تاريخًا من اليوم حتى موعد التسليم",
              "Choose today through the due date",
            )
          : result.error
            ? reasons[result.error]
            : "";
  return (
    <Dialog title={t("نقل ساعات", "Move hours")} close={close}>
      <form
        className="portionMove"
        onSubmit={(e) => {
          e.preventDefault();
          if (!warning && !pending) save(command);
        }}
      >
        <div className="portionHeader">
          <small>
            {l(people[a.owner])} · {l(job.project)}
          </small>
          <div className="between">
            <strong>{l(a.title)}</strong>
            <b>{hr(a.hours!)}</b>
          </div>
          <span>
            {date(from)} · {hr(source)} {t("قابلة للنقل", "available to move")}
          </span>
        </div>
        <div className="portionControls">
          <label>
            {t("الساعات", "Hours to move")}
            <input
              autoFocus
              type="number"
              inputMode="decimal"
              min=".25"
              max={source}
              step=".25"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
          <label>
            {t("اليوم الجديد", "Destination")}
            <input
              type="date"
              min={start}
              max={end}
              required
              value={dest}
              onChange={(e) => setDest(e.target.value)}
            />
          </label>
        </div>
        <small>
          {t("حسب التبعيات والتسليم", "Dependencies and delivery")} ·{" "}
          {date(start)} – {date(end)}
        </small>
        <div aria-live="polite" className="portionResult">
          {dest && from !== dest && result.error !== "amount" && (
            <div className="impact">
              <small>{t("الحمل", "Load")}</small>
              <small>{t("قبل", "Before")}</small>
              <small>{t("بعد", "After")}</small>
              {[current, target].map((c, i) => (
                <React.Fragment key={c.date}>
                  <b>{date(c.date)}</b>
                  <span dir="ltr">
                    {c.used} / {hr(c.capacity)}
                  </span>
                  <b
                    className={i && target.free < hours ? "red" : ""}
                    dir="ltr"
                  >
                    {c.used + (i ? hours : -hours)} / {hr(c.capacity)}
                  </b>
                </React.Fragment>
              ))}
            </div>
          )}
          {warning ? (
            <div className="shiftWarning" role="alert">
              {warning}
              {!blocked &&
                result.error === "full" &&
                " · " + t("المتاح ", "Free ") + hr(Math.max(0, target.free))}
              {candidate && !blocked && (
                <button
                  className="outline"
                  type="button"
                  onClick={() => setDest(candidate)}
                >
                  {t("استخدم ", "Use ")}
                  {date(candidate)}
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="portionBalance">
                <span>
                  {t("يبقى في ", "Left on ")}
                  {date(from)} <b>{hr(source - hours)}</b>
                </span>
                <span>
                  {t("متاح في ", "Free on ")}
                  {date(dest)} <b>{hr(target.free - hours)}</b>
                </span>
              </div>
              {!!merged && (
                <b className="mergeNotice">
                  {t("بعد الدمج في ", "Merged on ")}
                  {date(dest)} · {hr(merged + hours)}
                </b>
              )}
            </>
          )}
        </div>
        <small>
          {t("موعد العميل ثابت في ", "Client due date stays ")}
          {date(a.due)} · {t("الوقت المسجّل محفوظ", "Logged time stays intact")}
        </small>
        <div className="between">
          <button type="button" onClick={cancel} disabled={pending}>
            {t("إلغاء", "Cancel")}
          </button>
          <button className="primary" disabled={!!warning || pending}>
            <Check />
            {t("تأكيد النقل", "Confirm move")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function elapsedText(ms: number) {
  const sec = Math.floor(Math.abs(ms) / 1000);
  return [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
function Watch({ r }: { r?: Running }) {
  const [, set] = state(0);
  useEffect(() => {
    if (!r?.started) return;
    const id = setInterval(() => set((n) => n + 1), 500);
    return () => clearInterval(id);
  }, [r?.started]);
  return <bdi dir="ltr">{elapsedText(r ? tick(r) : 0)}</bdi>;
}
function TimeLink({ taskKey }: { taskKey?: string }) {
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
function NextTask() {
  const active = s.time?.timers ?? [];
  const j = jobs(s)
    .filter(
      (j) =>
        available(j) &&
        (!actor || j.task.owner === actor) &&
        (!j.key.startsWith("0-") || active.some((r) => r.key === j.key)),
    )
    .sort(
      (a, b) =>
        Number(active.some((r) => r.key === b.key)) -
          Number(active.some((r) => r.key === a.key)) ||
        startsOn(a.task).localeCompare(startsOn(b.task)),
    )[0];
  if (!j) return <TimeLink />;
  const timer = active.find((r) => r.key === j.key);
  return (
    <div className="nextWork">
      <div>
        <b className="line">
          <Activity />
          {timer
            ? t("تسجيل مفتوح", "Open timer")
            : j.task.due < day()
              ? t("الأولوية الآن · مهمة متأخرة", "Next up · Overdue")
              : t("الإجراء التالي", "Next action")}
        </b>
        <h2>{l(j.task.title)}</h2>
        <span>
          {l(j.project)} · {l(people[j.task.owner])} · {date(j.task.due)}
        </span>
      </div>
      <div className="line">
        <button className="primary" onClick={() => go("/time?task=" + j.key)}>
          <Timer />
          {timer ? <Watch r={timer} /> : t("فتح المهمة", "Open task")}
        </button>
        <TimeLink />
      </div>
    </div>
  );
}
type ReviewDay = ReturnType<typeof timeReview>["days"][number];
function DayStrip({
  days,
  chosen,
  choose,
}: {
  days: ReviewDay[];
  chosen: ReviewDay;
  choose: (v: string) => void;
}) {
  const high = Math.max(1, ...days.flatMap((d) => [d.total, d.estimate]));
  const logged = t("مسجّل", "Logged"),
    planned = t("مخطط", "Planned");
  return (
    <section
      className="weekBreakdown"
      aria-label={t("تفصيل أيام الأسبوع", "Daily breakdown")}
    >
      <div className="dayLegend">
        <span>{logged}</span>
        <span>{planned}</span>
        <span>
          <b>!</b>
          {t("فرق", "Difference")}
        </span>
      </div>
      <div className="daysGrid">
        {days.map((d) => {
          const name = new Date(d.date + "T12:00Z").toLocaleDateString(
            locale(),
            { weekday: "short" },
          );
          const label = [
            date(d.date, true),
            logged + " " + elapsedText(d.total),
            planned + " " + elapsedText(d.estimate),
            d.unknown ? t("بلا تقدير", "Unestimated") : "",
            d.attention ? t("فرق", "Difference") : "",
          ].join(" ");
          return (
            <button
              key={d.date}
              data-day={d.date}
              aria-label={label}
              aria-pressed={chosen === d}
              onClick={() => choose(d.date)}
            >
              <span className="dayName">
                <span className="fullWeekday">{name}</span>
                <span className="compactWeekday">
                  {name.replace(/^ال/, "")}
                </span>
                <b>{+d.date.slice(-2)}</b>
              </span>
              <span className="dayBars" aria-hidden="true">
                {[d.total, d.estimate].map((n, i) => (
                  <i
                    key={i}
                    style={{
                      height: n ? Math.max(5, (n / high) * 100) + "%" : "0",
                    }}
                  />
                ))}
              </span>
              <span className="dayNumbers" dir="ltr">
                {elapsedText(d.total)}
                <span>{elapsedText(d.estimate)}</span>
              </span>
              <span className={d.attention ? "dayMarker" : "dayQuiet"}>
                {d.attention ? "!" : d.rows.length ? "✓" : "–"}
              </span>
            </button>
          );
        })}
      </div>
      <div className="dayHeading" aria-live="polite">
        <h2>{date(chosen.date, true)}</h2>
        <div>
          <span>
            {logged} <bdi>{elapsedText(chosen.total)}</bdi>
          </span>
          <span>
            {chosen.unknown ? t("تقدير معروف", "Known plan") : planned}{" "}
            <bdi>{elapsedText(chosen.estimate)}</bdi>
          </span>
        </div>
      </div>
    </section>
  );
}
function TimePage() {
  const q = new URLSearchParams(location.search),
    key = q.get("task");
  const anchor = q.get("week") ?? "";
  const cursor =
    /^20\d\d-\d\d-\d\d$/.test(anchor) &&
    Number.isFinite(Date.parse(anchor)) &&
    day(0, Date.parse(anchor)) === anchor
      ? anchor
      : day();
  const memberParam = (value: string | null) =>
    value !== null && /^[012]$/.test(value) ? Number(value) : -1;
  const report = timeReview(s, cursor, actor, memberParam(q.get("member")));
  const { week, days, member, total, estimate } = report;
  const selected = days.find((x) => x.date === q.get("day"));
  const next = nextDifference(days, selected?.date ?? "");
  const rows = selected?.rows ?? report.rows;
  const link = (
    weekDate = cursor,
    who = member,
    chosen = selected?.date ?? "",
  ) =>
    "/time?week=" +
    weekDate +
    (who >= 0 ? "&member=" + who : "") +
    (chosen ? "&day=" + chosen : "");
  const changeView = (href: string) => {
    history.replaceState(history.state, "", href);
    refresh();
  };
  const set = (v: string) => changeView(link(v, member, selected ? v : ""));
  const detail = (j: Job, owner: number) =>
    go(link() + "&task=" + j.key + "&owner=" + owner);
  if (key) {
    const j =
      jobs(s).find((j) => j.key === key) ??
      report.rows.find((r) => r.j.key === key)?.j;
    const who = member >= 0 ? member : memberParam(q.get("owner"));
    if (
      actor &&
      j?.task.owner !== actor &&
      !s.time?.entries.some((e) => e.key === key && e.owner === actor)
    )
      return <Empty />;
    return j ? (
      <TaskTime
        j={j}
        back={link()}
        selected={selected?.date}
        owner={who}
        member={member}
      />
    ) : (
      <Empty />
    );
  }
  const over = report.rows
    .flatMap((r) =>
      r.estimate && r.actual > r.estimate
        ? [{ j: r.j, owner: r.owner, diff: r.actual - r.estimate }]
        : [],
    )
    .sort((a, b) => b.diff - a.diff)[0];
  return (
    <section className="timePage">
      <Back />
      <div className="between wrap">
        <h1>{t("مراجعة الأسبوع", "Weekly time")}</h1>
        <div className="line weekPick">
          <button
            aria-label={t("الأسبوع السابق", "Previous week")}
            onClick={() => set(plus(selected?.date ?? cursor, -7))}
          >
            {en ? <ChevronLeft /> : <ChevronRight />}
          </button>
          <b>
            {date(week[0])} – {date(week[6])} · {week[0].slice(0, 4)}
          </b>
          <button
            aria-label={t("الأسبوع التالي", "Next week")}
            onClick={() => set(plus(selected?.date ?? cursor, 7))}
          >
            {en ? <ChevronRight /> : <ChevronLeft />}
          </button>
          <button className="outline" onClick={() => set(day())}>
            {t("اليوم", "Today")}
          </button>
        </div>
      </div>
      <div className="weeklyTotals" data-daily={!!selected}>
        <div>
          {selected
            ? t("مسجّل الأسبوع", "Week logged")
            : t("الوقت المسجّل", "Logged time")}
          <strong dir="ltr">{elapsedText(total)}</strong>
        </div>
        <div>
          {selected
            ? t("تقدير الأسبوع", "Week estimate")
            : t("التقدير المعروف", "Known estimates")}
          <strong dir="ltr">{elapsedText(estimate)}</strong>
        </div>
        {!selected && over && (
          <button
            className="biggest"
            onClick={() => detail(over.j, over.owner)}
          >
            <CircleAlert />
            <span>
              {t("أكبر تجاوز", "Largest overrun")} · {l(over.j.task.title)}
              <bdi dir="ltr">+{elapsedText(over.diff)}</bdi>
            </span>
            {en ? <ChevronRight /> : <ChevronLeft />}
          </button>
        )}
        <select
          aria-label={t("عضو الفريق", "Team member")}
          value={member}
          disabled={!!actor}
          onChange={(e) => changeView(link(cursor, +e.target.value))}
        >
          <option value="-1">{t("كل الفريق", "All members")}</option>
          <Options items={people} />
        </select>
      </div>
      <div className="between wrap timeSwitch">
        <div role="group" aria-label={t("طريقة العرض", "View")}>
          <button
            aria-pressed={!selected}
            onClick={() => changeView(link(cursor, member, ""))}
          >
            {t("الأسبوع", "Week")}
          </button>
          <button
            aria-pressed={!!selected}
            onClick={() => {
              if (!selected) changeView(link(cursor, member, next ?? cursor));
            }}
          >
            <CalendarDays />
            {t("حسب اليوم", "By day")}
          </button>
        </div>
        {next && (!selected || next !== selected.date) && (
          <button
            className="link"
            onClick={() => changeView(link(cursor, member, next))}
          >
            <GitCompareArrows />
            {selected
              ? t("الفرق التالي", "Next difference")
              : t("راجع الفروق", "Review differences")}{" "}
            · {days.filter((d) => d.attention).length}
          </button>
        )}
      </div>
      {selected ? (
        <DayStrip
          days={days}
          chosen={selected}
          choose={(v) => changeView(link(cursor, member, v))}
        />
      ) : (
        <small>
          {t(
            "الوقت حسب تاريخ القيد وصاحبه، والتقدير حسب يوم العمل والمسؤول الحالي.",
            "Saved time follows the entry date and original owner. Estimates follow the current plan.",
          )}
        </small>
      )}
      <div className="box timeRows">
        {!rows.length &&
          (selected ? (
            <p className="empty">
              {t(
                "لا مهام أو قيود لهذا اليوم",
                "No tasks or entries on this day",
              )}
            </p>
          ) : (
            <Empty />
          ))}
        {rows.map(({ j, owner, actual, estimate, planned, work }) => (
          <button
            key={j.key + "@" + owner}
            data-source={j.key}
            data-owner={owner}
            onClick={() => detail(j, owner)}
          >
            <div>
              <strong>{l(j.task.title)}</strong>
              <small>
                {l(j.project)} · {l(people[owner])}
              </small>
              {selected && (
                <span className="dayFlag">
                  {!planned
                    ? t("خارج الخطة", "Unplanned")
                    : !estimate
                      ? t("بلا تقدير", "Unestimated")
                      : !actual
                        ? t("مخطط بلا تسجيل", "Planned · no log")
                        : actual > estimate
                          ? t("فوق التقدير", "Over estimate")
                          : actual < estimate
                            ? t("دون التقدير", "Below estimate")
                            : t("مطابق للتقدير", "On estimate")}
                  {!!work.length &&
                    " · " + t("القيود ", "Entries ") + work.length}
                </span>
              )}
              {estimate && (
                <div className="durationBar">
                  <span
                    style={{
                      width: Math.min((actual / estimate) * 100, 100) + "%",
                      background:
                        actual > estimate ? "var(--red)" : "var(--green)",
                    }}
                  />
                </div>
              )}
            </div>
            <div>
              <small>{t("الفعلي", "Logged")}</small>
              <bdi>{elapsedText(actual)}</bdi>
            </div>
            <div>
              <small>{t("التقدير", "Estimate")}</small>
              {estimate ? (
                <bdi>{elapsedText(estimate)}</bdi>
              ) : planned ? (
                t("بلا تقدير", "Unknown")
              ) : (
                t("خارج الخطة", "Unplanned")
              )}
            </div>
            <div className={estimate && actual > estimate ? "red" : ""}>
              <small>{t("الفرق", "Variance")}</small>
              <bdi dir="ltr">
                {estimate
                  ? (actual > estimate ? "+" : actual < estimate ? "−" : "") +
                    elapsedText(actual - estimate)
                  : "—"}
              </bdi>
            </div>
            {en ? <ChevronRight /> : <ChevronLeft />}
          </button>
        ))}
      </div>
      <WorkLink anchor={selected?.date ?? cursor} />
    </section>
  );
}
function TaskTime({
  j,
  member,
  back,
  selected,
  owner,
}: {
  j: Job;
  member: number;
  back: string;
  selected?: string;
  owner: number;
}) {
  const [full, showFull] = state(!selected);
  const defaultDate = selected && selected <= day() ? selected : day();

  const { key, task } = j;
  const [issue, report] = state(false),
    [busy, wait] = state(false),
    [discard, ask] = state(false);
  const [editing, pick] = state<Entry>(),
    [note, write] = state(""),
    [dateValue, setDay] = state(defaultDate),
    [minutes, amount] = state(""),
    [seconds, secs] = state(0);
  const [version, versionSet] = state<string>();
  const logged = (s.time?.entries ?? [])
    .filter(
      (e) =>
        e.key === key &&
        (member < 0 || member === e.owner) &&
        (full || (e.date === selected && (owner < 0 || owner === e.owner))),
    )
    .reverse();
  const timer = s.time?.timers.find((r) => r.owner === task.owner),
    own = timer?.key === key ? timer : undefined;
  const locked =
    !available(j) ||
    (!!actor && actor !== task.owner) ||
    (member >= 0 && member !== task.owner) ||
    (!full && owner >= 0 && owner !== task.owner);
  const token = snapshot(s, key);
  const edit = (x?: Entry) => {
    pick(x);
    amount(x ? String(Math.floor(x.ms / 60000)) : "");
    secs(x ? Math.floor(x.ms / 1000) % 60 : 0);
    write(x?.note ?? "");
    setDay(x?.date ?? defaultDate);
    versionSet(x ? token : undefined);
    report(false);
  };
  async function save(a: Action) {
    wait(true);
    const expected = a.kind === "manual" ? (version ?? token) : token;
    const ok = await change((data) => track(data, key, actor, expected, a), undefined, true);
    notify(ok ? t("تم الحفظ", "Saved") : "");
    report(!ok);
    wait(false);
    ask(false);
    if (ok && a.kind === "manual") edit();
  }
  return (
    <section className="timePage">
      <div className="between wrap">
        <Back url={back} text={t("مراجعة الأسبوع", "Weekly time")} />
        {!key.startsWith("0-") && (
          <button
            className="link"
            onClick={() => go("/projects/" + key.split("-")[0])}
          >
            <FolderKanban />
            {l(j.project)}
          </button>
        )}
      </div>
      <h1>{l(task.title)}</h1>
      <p className="line wrap">
        <Avatar i={task.owner} />
        {l(people[task.owner])} · {date(task.due)} ·{" "}
        {task.hours
          ? t("التقدير ", "Estimate ") + hr(task.hours)
          : t("بلا تقدير", "Unestimated")}
      </p>
      {issue && (
        <p role="alert" className="red">
          {t(
            "تعذّر الحفظ. تحقق من التكرار والمدة أو أعد فتح السجل بعد أي تعديل آخر.",
            "Cannot save. Check duplicates and duration, or reopen after another change.",
          )}
        </p>
      )}
      <div className="timeGrid">
        <div>
          {locked ? (
            <div className="box pad line">
              <LockKeyhole />
              {j.closed
                ? t("مهمة مغلقة · للقراءة فقط", "Closed task · Read only")
                : t(
                    "تحقق من المسؤول والتبعيات",
                    "Check owner and dependencies",
                  )}
            </div>
          ) : (
            <>
              <div className="clockPanel">
                <div className="line">
                  <Timer />
                  {own
                    ? own.started
                      ? t("قيد التسجيل", "Running")
                      : t("متوقف مؤقتًا", "Paused")
                    : t("مؤقت المهمة", "Task timer")}
                </div>
                <div className="clockDigits">
                  <Watch r={own} />
                </div>
                <div className="line wrap">
                  {timer && !own ? (
                    <button
                      className="outline"
                      onClick={() => go("/time?task=" + timer.key)}
                    >
                      {t("عرض المؤقت المفتوح", "View open timer")}
                    </button>
                  ) : !own ? (
                    <button
                      disabled={busy}
                      className="primary"
                      onClick={() => save({ kind: "start" })}
                    >
                      <Play />
                      {t("بدء المؤقت", "Start timer")}
                    </button>
                  ) : discard ? (
                    <>
                      <button
                        className="outline red"
                        onClick={() => save({ kind: "discard" })}
                      >
                        {t("تأكيد الإلغاء", "Discard timer")}
                      </button>
                      <button onClick={() => ask(false)}>
                        {t("رجوع", "Back")}
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        disabled={busy}
                        className="primary"
                        onClick={() =>
                          save({ kind: own.started ? "pause" : "resume" })
                        }
                      >
                        {own.started ? (
                          <>
                            <Pause />
                            {t("إيقاف مؤقت", "Pause")}
                          </>
                        ) : (
                          <>
                            <Play />
                            {t("استئناف", "Resume")}
                          </>
                        )}
                      </button>
                      <button
                        disabled={busy}
                        className="outline"
                        onClick={() => save({ kind: "finish" })}
                      >
                        <Square />
                        {t("إنهاء وحفظ", "Stop & save")}
                      </button>
                      <button
                        aria-label={t("إلغاء المؤقت", "Cancel timer")}
                        onClick={() => ask(true)}
                      >
                        <Trash2 />
                      </button>
                    </>
                  )}
                </div>
                <small>
                  {t(
                    "يُحفظ الوقت في يوم البدء. أنهِ المؤقت قبل إغلاق المهمة أو نقلها.",
                    "Time is saved on the start date. End the timer before closing or reassigning.",
                  )}
                </small>
              </div>
              <form
                className="box pad timeForm"
                onSubmit={(e) => {
                  e.preventDefault();
                  save({
                    kind: "manual",
                    id: editing?.id,
                    note,
                    date: dateValue,
                    ms: (Number(minutes) * 60 + seconds) * 1000,
                  });
                }}
              >
                <h2>
                  {editing
                    ? t("تصحيح القيد", "Edit entry")
                    : t("إدخال يدوي", "Manual entry")}
                </h2>
                <div className="moveFields">
                  <label>
                    {t("يوم العمل", "Entry date")}
                    <input
                      type="date"
                      max={day()}
                      value={dateValue}
                      required
                      onChange={(e) => setDay(e.target.value)}
                    />
                  </label>
                  <label>
                    {t("الدقائق", "Minutes")}
                    <input
                      type="number"
                      min="0"
                      max="1440"
                      required
                      value={minutes}
                      onChange={(e) => amount(e.target.value)}
                    />
                  </label>
                  {editing && (
                    <label>
                      {t("الثواني", "Seconds")}
                      <input
                        type="number"
                        min="0"
                        max="59"
                        required
                        value={seconds}
                        onChange={(e) => secs(+e.target.value)}
                      />
                    </label>
                  )}
                </div>
                <label>
                  {t("ملاحظة داخلية", "Internal note")}
                  <input
                    maxLength={200}
                    value={note}
                    onChange={(e) => write(e.target.value)}
                  />
                </label>
                <div className="line">
                  <button
                    className="primary"
                    disabled={busy || (!Number(minutes) && !seconds)}
                  >
                    <Check />
                    {editing
                      ? t("حفظ التعديل", "Save changes")
                      : t("تسجيل الوقت", "Log time")}
                  </button>
                  {editing && (
                    <button type="button" onClick={() => edit()}>
                      {t("إلغاء", "Cancel")}
                    </button>
                  )}
                </div>
              </form>
            </>
          )}
        </div>
        <div className="box pad entries">
          <div className="between wrap">
            <h2>{t("سجل المهمة", "Task history")}</h2>
            <strong dir="ltr">
              {elapsedText(logged.reduce((n, e) => n + e.ms, 0))}
            </strong>
          </div>
          <small>
            {full
              ? t("كل الأسابيع · خاص بالفريق", "All weeks · Team only") +
                (member >= 0 ? " · " + l(people[member]) : "")
              : date(selected!, true) +
                (owner >= 0 ? " · " + l(people[owner]) : "")}
            {selected && (
              <button className="link" onClick={() => showFull(!full)}>
                {full
                  ? t("اليوم المحدد", "Selected day")
                  : t("كل الأسابيع", "All weeks")}
              </button>
            )}
          </small>
          {!logged.length && (
            <p className="empty">
              {t(
                full
                  ? "لا توجد ساعات محفوظة لهذه المهمة."
                  : "لا قيود لهذا اليوم.",
                full
                  ? "No time saved for this task."
                  : "No entries for this day.",
              )}
            </p>
          )}
          {logged.map((e) => (
            <article key={e.id}>
              <div className="between">
                <strong dir="ltr">{elapsedText(e.ms)}</strong>
                <small>
                  {date(e.date)} ·{" "}
                  {e.source === "timer"
                    ? t("مؤقت", "Timer")
                    : t("يدوي", "Manual")}
                </small>
              </div>
              <div className="between">
                <span>{l(people[e.owner])}</span>
                {!locked && (
                  <button
                    className="link"
                    onClick={() => {
                      edit(e);
                      document
                        .querySelector<HTMLInputElement>(
                          ".timeForm input[type=number]",
                        )
                        ?.focus();
                    }}
                  >
                    <PenLine />
                    {t("تصحيح", "Edit")}
                  </button>
                )}
              </div>
              <p>{e.note}</p>
              <button
                className="link"
                onClick={() =>
                  go(
                    "/time?week=" +
                      e.date +
                      (selected ? "&day=" + e.date : "") +
                      (owner >= 0 ? "&member=" + owner : ""),
                  )
                }
              >
                {t("مراجعة هذا الأسبوع", "Review this week")}
              </button>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

type ChangeRecord = ReturnType<typeof publicRequests>[number];
function scopeLabel(r?: ChangeRecord) {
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
function ScopeLink({ d, guest }: { d: Deal; guest: boolean }) {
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
function ScopePage({ d: live, guest }: { d: Deal; guest: boolean }) {
  const [d, refreshData] = state(live);
  const list = publicRequests(d),
    latestRequest = list.at(-1);
  const requested = list.findIndex(
    (r) => r.key === new URLSearchParams(location.search).get("scope"),
  );
  const [index, choose] = state(requested >= 0 ? requested : list.length - 1),
    [edition, select] = state(-1);
  const r = list[index],
    v = r?.versions[edition < 0 ? r.versions.length - 1 : edition];
  const [add, newRequest] = state(!latestRequest),
    [editing, revise] = state(false),
    [description, describe] = state(""),
    [comment, write] = state(""),
    [busy, wait] = state(false),
    [failed, fail] = state(false);
  const token = revision(d),
    stale =
      token !== revision(live) ||
      (!guest &&
        !actor &&
        d.requests?.at(-1)?.draft?.key !== live.requests?.at(-1)?.draft?.key);
  const root = (guest ? "/portal/" : "/projects/") + d.id;
  const fresh = () => {
    refreshData(find(s, d.id));
    choose(
      find(s, d.id).requests?.length ? find(s, d.id).requests!.length - 1 : -1,
    );
    select(-1);
    revise(false);
    newRequest(false);
    write("");
    describe("");
    fail(false);
  };
  const run = async (fn: (data: Data) => void) => {
    wait(true);
    const ok = await change(fn);
    wait(false);
    if (ok) {
      fresh();
      window.scrollTo(0, 0);
    } else fail(true);
  };
  const current = r === latestRequest && !r?.decision;
  const manager = !guest && !actor;
  const disabled = busy || stale || !!d.delivery || d.archived;
  const canDecide = guest && current && v && v === r.versions.at(-1);
  const internal = d.requests?.[index]?.versions.at(-1);
  const outdated =
    v &&
    ((internal && !matches(s, live, internal)) ||
      JSON.stringify(v.before) !== JSON.stringify(basis(d)) ||
      v.due < day());
  const approved = d.amendments?.find((a) => a.request === r?.key);
  function openEntry(i: number) {
    if (i !== index || add || v !== r?.versions.at(-1)) {
      choose(i);
      select(-1);
      revise(false);
      write("");
      newRequest(false);
    }
    requestAnimationFrame(() =>
      document.getElementById("scopeDetail")?.focus(),
    );
  }
  return (
    <section className="scopePage">
      {manager && d.reviews?.map(x=>x.classification && x.classification!=="included" && x.classification.request===r?.key ?
        <button className="link" key={x.key} onClick={()=>go(feedbackUrl(d,x.key))}>{t("تصنيف التعديل","Classify change")} · V{x.version}</button> : null)}
      <div className="between wrap">
        <Back
          url={root}
          text={guest ? t("ملخص المشروع", "Project summary") : l(d.name)}
        />
        {!guest && (
          <button
            className="link"
            onClick={() => go("/portal/" + d.id + "?scope=latest")}
          >
            <ExternalLink />
            {t("بوابة العميل", "Client portal")}
          </button>
        )}
      </div>
      <div className="between wrap">
        <div>
          <small>
            {l(d.name)} · Q-{d.id} / V{latest(d)!.v}
          </small>
          <h1>{t("تغيير نطاق المشروع", "Project scope changes")}</h1>
        </div>
        {!!latestRequest?.decision && !add && !d.delivery && !d.archived && (
          <button className="primary" onClick={() => newRequest(true)}>
            <Plus />
            {t("طلب جديد", "New request")}
          </button>
        )}
      </div>
      {!d.delivery && !d.archived && (
        <ContractSummary
          d={d}
          current={live}
          onOpen={() => openEntry(list.length - 1)}
        />
      )}
      {(stale || failed) && (
        <div className="between wrap scopeWarning" role="alert">
          {t(
            "تغيّر السجل أو تعذّر الحفظ. راجع أحدث نسخة قبل المتابعة.",
            "Record changed or save failed. Review the latest version first.",
          )}
          <button className="outline" onClick={fresh}>
            {t("تحديث السجل", "Refresh record")}
          </button>
        </div>
      )}
      {d.delivery || d.archived ? (
        <p>
          {t(
            "هذا التسليم القديم محفوظ للقراءة فقط.",
            "This legacy handoff is read only.",
          )}
        </p>
      ) : add || !r ? (
        <div className="scopeLayout scopeCompose">
          <ContractHistory d={d} selected={-1} onSelect={openEntry} />
          <form
            className="box pad scopeNew"
            onSubmit={(e) => {
              e.preventDefault();
              run((x) =>
                requestScope(
                  x,
                  d.id,
                  token,
                  guest ? "client" : "team",
                  description,
                ),
              );
            }}
          >
            <h2 className="line">
              <GitCompareArrows />
              {t("طلب تغيير", "Request a change")}
            </h2>
            <p>
              {t(
                "صف المطلوب ليراجعه الفريق والعميل. تبقى الخطة الحالية حتى يعتمد العميل اقتراحًا.",
                "Describe the change for both parties. The current plan stays in place until the client approves a proposal.",
              )}
            </p>
            <label>
              {t("وصف التغيير", "Change description")}
              <textarea
                required
                maxLength={500}
                value={description}
                onChange={(e) => describe(e.target.value)}
              />
            </label>
            <div className="line">
              <button
                className="primary"
                disabled={disabled || !description.trim()}
              >
                {t("تسجيل الطلب", "Record request")}
              </button>
              {r && (
                <button type="button" onClick={() => newRequest(false)}>
                  {t("إلغاء", "Cancel")}
                </button>
              )}
            </div>
          </form>
        </div>
      ) : (
        <div className="scopeLayout">
          <ContractHistory d={d} selected={index} onSelect={openEntry} />
          <div className="box scopeBody" id="scopeDetail" tabIndex={-1}>
            <div className="scopeHeader">
              <div className="between wrap">
                <strong>
                  CR-{index + 1} ·{" "}
                  {r.by === "client"
                    ? t("طلب العميل", "Client request")
                    : t("طلب الفريق", "Team request")}
                </strong>
                <small>{stamp(r.at)}</small>
              </div>
              <p dir="auto">{r.description}</p>
              {v && (
                <div className="between wrap">
                  <span className="badge b1">{scopeLabel(r)}</span>
                  <select
                    aria-label={t("نسخة الاقتراح", "Proposal version")}
                    value={v.key}
                    onChange={(e) => {
                      select(
                        r.versions.findIndex((a) => a.key === e.target.value),
                      );
                      write("");
                      revise(false);
                    }}
                  >
                    {r.versions.map((x, i) => (
                      <option value={x.key} key={x.key}>
                        {en ? "V" + (i + 1) : "النسخة " + (i + 1)} ·{" "}
                        {stamp(x.at)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            {manager && current && (!v || editing) ? (
              <Proposal
                key={
                  r.key +
                  String(editing) +
                  (d.requests?.[index]?.draft?.key ?? "")
                }
                d={d}
                disabled={disabled}
                cancel={v ? () => revise(false) : undefined}
                saveDraft={(offer, raw) =>
                  run((x) =>
                    storeDraft(
                      x,
                      d.id,
                      token,
                      actor,
                      d.requests?.[index]?.draft?.key,
                      offer,
                      raw,
                    ),
                  )
                }
                save={(offer) =>
                  run((x) =>
                    propose(
                      x,
                      d.id,
                      token,
                      actor,
                      offer,
                      d.requests?.[index]?.draft?.key,
                    ),
                  )
                }
              />
            ) : !v ? (
              <div className="pad">
                <h2>
                  {t("بانتظار اقتراح المدير", "Waiting for a manager proposal")}
                </h2>
                <p>
                  {t(
                    "لا تغيير في المواعيد أو التكلفة حتى الاعتماد.",
                    "Dates and cost stay unchanged until approval.",
                  )}
                </p>
              </div>
            ) : (
              <div className="scopeReview">
                {canDecide && !disabled && (
                  <button
                    className="link jumpDecision"
                    onClick={() =>
                      document.getElementById("scopeComment")?.focus()
                    }
                  >
                    <ChevronDown />
                    {t("انتقل إلى القرار", "Go to decision")}
                  </button>
                )}
                {r.decision || v !== r.versions.at(-1) ? (
                  <details className="archivedDiff" key={v.key}>
                    <summary>
                      {t("عرض الفروق", "Show changes")} ·{" "}
                      <bdi>+ {money(v.price)}</bdi>
                    </summary>
                    <Comparison v={v} />
                  </details>
                ) : (
                  <Comparison v={v} />
                )}
                {!guest &&
                  manager &&
                  d.requests?.[index].versions.find((a) => a.key === v.key)
                    ?.privateNote && (
                    <div className="privateScope">
                      <LockKeyhole /> {t("للمدير فقط", "Manager only")} ·{" "}
                      {
                        d.requests[index].versions.find((a) => a.key === v.key)
                          ?.privateNote
                      }
                    </div>
                  )}
                {v !== r.versions.at(-1) ? (
                  <p>
                    {t(
                      "نسخة سابقة للقراءة فقط",
                      "Superseded version · Read only",
                    )}
                  </p>
                ) : r.decision ? (
                  <div
                    className={"scopeVerdict " + (approved ? "" : "declined")}
                  >
                    <h2 className="line">
                      {approved ? <CheckCircle2 /> : <X />}
                      {approved
                        ? t("ملحق رقم ", "Amendment ") + approved.number
                        : t("رُفض الاقتراح", "Proposal declined")}{" "}
                      · V{r.versions.length}
                    </h2>
                    <p>{r.decision.comment}</p>
                    {approved && manager && (
                      <WorkJump d={live} number={approved.number} />
                    )}

                    <small>
                      {stamp(r.decision.at)} ·{" "}
                      {approved
                        ? t(
                            "أُضيفت المهام وبقي العرض الأصلي محفوظًا",
                            "Tasks added. Original quote preserved.",
                          )
                        : t("لم تتغير الخطة", "Plan unchanged")}
                    </small>
                  </div>
                ) : (
                  <>
                    {manager && internal?.plan && (
                      <TeamEffect
                        data={s}
                        deal={live}
                        offer={internal}
                        slots={internal.plan.slots}
                      />
                    )}
                    {outdated && (
                      <p role="alert" className="red">
                        {t(
                          "تغيّرت الخطة أو مضى الموعد. يلزم إصدار محدّث للموافقة.",
                          "Plan changed or deadline passed. A new version is required for approval.",
                        )}
                      </p>
                    )}
                    {canDecide ? (
                      <form onSubmit={(e) => e.preventDefault()}>
                        <label>
                          {t("تعليق القرار", "Decision comment")}
                          <textarea
                            maxLength={500}
                            required
                            id="scopeComment"
                            placeholder={t(
                              "أضف تعليقًا لتفعيل القرار",
                              "Add a comment to enable your decision",
                            )}
                            value={comment}
                            onChange={(e) => write(e.target.value)}
                          />
                        </label>
                        <div className="line wrap">
                          {[true, false].map((yes) => (
                            <button
                              key={String(yes)}
                              type="button"
                              className={yes ? "primary" : "outline red"}
                              disabled={
                                disabled ||
                                !comment.trim() ||
                                (yes && !!outdated)
                              }
                              onClick={() =>
                                run((data) =>
                                  decideScope(
                                    data,
                                    d.id,
                                    token,
                                    v.key,
                                    yes,
                                    comment,
                                  ),
                                )
                              }
                            >
                              {yes ? <Check /> : <X />}
                              {yes
                                ? t("اعتماد", "Approve")
                                : t("رفض", "Decline")}{" "}
                              V{r.versions.length}
                            </button>
                          ))}
                        </div>
                      </form>
                    ) : (
                      manager && (
                        <button
                          className="outline"
                          onClick={() => revise(true)}
                        >
                          <PenLine />
                          {t("إعداد نسخة جديدة", "Revise proposal")}
                        </button>
                      )
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
type PublicOffer = ChangeRecord["versions"][number];
function Comparison({ v }: { v: PublicOffer }) {
  const b = v.before;
  return (
    <>
      <div className="scopeDelta">
        <div>
          <small>{t("الملحق المقترح", "Proposed addition")}</small>
          <h2 dir="auto">{v.output}</h2>
        </div>
        <bdi>+ {money(v.price)}</bdi>
      </div>
      <div className="scopeCompare">
        <small>{t("الأثر", "Impact")}</small>
        <small>{t("قبل", "Before")}</small>
        <small>{t("بعد", "After")}</small>
        <b>{t("النطاق", "Scope")}</b>
        <span>{b.scope.map(l).join(" · ")}</span>
        <span>
          {t("السابق مع ", "Existing + ")}
          {v.output}
        </span>
        <b>{t("المهام", "Tasks")}</b>
        <span>{b.tasks.length}</span>
        <span>{b.tasks.length + v.steps.length}</span>
        <b>{t("ساعات الملاحق", "Add-on hours")}</b>
        <span>{hr(b.hours)}</span>
        <span>{hr(b.hours + increase(v))}</span>
        <b>{t("التسليم", "Delivery")}</b>
        <span>
          {date(b.due)} <bdi>{b.due.slice(0, 4)}</bdi>
        </span>
        <span>
          {date(v.due)} <bdi>{v.due.slice(0, 4)}</bdi>
        </span>
        <b>{t("الإجمالي", "Total")}</b>
        <bdi>{money(b.cost)}</bdi>
        <bdi>{money(b.cost + v.price)}</bdi>
      </div>
      <details>
        <summary>
          {t("المهام الأصلية", "Existing tasks")} · {b.tasks.length}
        </summary>
        {b.tasks.map((title, i) => (
          <p key={i}>
            {i + 1}. {l(title)}
          </p>
        ))}
      </details>
      <strong>
        {t("المهام المضافة بالترتيب", "Additional tasks in order")}
      </strong>
      {v.dep >= 0 && (
        <small>
          {t("بعد إكمال ", "After ")}
          {l(b.tasks[v.dep])}
        </small>
      )}
      {v.steps.map((a, i) => (
        <div className="between" key={i}>
          <span>
            {i + 1}. <bdi>{a.title}</bdi>
          </span>
          <bdi>{hr(a.hours)}</bdi>
        </div>
      ))}
      <small>
        {t(
          "الساعات تخص الملاحق فقط. لا يتضمن العرض الأصلي ساعات متفقًا عليها. المبالغ تجريبية.",
          "Hours cover add-ons only. The original quote has no agreed hours. All amounts are simulated.",
        )}
      </small>
    </>
  );
}
function Proposal({
  d,
  save,
  saveDraft,
  cancel,
  disabled,
}: {
  d: Deal;
  saveDraft: (x: Offer, raw: string) => void;
  save: (x: Offer) => void;
  cancel?: () => void;
  disabled: boolean;
}) {
  const request = d.requests!.at(-1)!;
  const old = request.draft?.offer ?? request.versions.at(-1);
  const before = basis(d),
    minimum = before.due > day() ? before.due : day();
  const [output, name] = state(old?.output ?? ""),
    [steps, update] = state(old?.steps ?? [{ title: "", hours: 1 }]),
    [owner, assign] = state(old?.owner ?? d.owner),
    [dep, link] = state(old?.dep ?? d.tasks.length - 1),
    [due, move] = state(old?.due ?? plus(minimum, 2)),
    [price, cost] = state(
      request.draft?.rawPrice ?? (old ? String(old.price / 100) : ""),
    ),
    [privateNote, note] = state(old?.privateNote ?? ""),
    [manual, allocate] = state<Place[] | undefined>(old?.plan?.slots),
    [undo, remember] = state<{ due: string; manual?: Place[] }>(),
    [base, refreshPlan] = state(s),
    [focusMode, focusOn] = state(false);
  const draft: Offer = {
    output,
    steps,
    owner,
    dep,
    due,
    price: parseMoney(price),
    privateNote,
  };
  const slots = manual ?? initialSlots(draft);
  const effect = impact(base, d, draft, slots);
  const shifted = effect.signature !== impact(s, d, draft, slots).signature;
  const offer = { ...draft, plan: { slots, signature: effect.signature } };
  const suggestion =
    effect.ok || slots.some((x) => x.parts)
      ? undefined
      : alternative(base, d, draft);
  const reset = () => {
    allocate(undefined);
    remember(undefined);
  };
  const value = parseMoney(price),
    valid =
      output.trim() &&
      price.trim() &&
      (value > 0 || /^0(\.0{1,2})?$/.test(price)) &&
      steps.every((a) => a.title.trim() && a.hours > 0);
  return (
    <form
      className={"scopeReview proposalForm " + (focusMode ? "planFocus" : "")}
      onSubmit={(e) => {
        e.preventDefault();
        if (!focusMode && valid && effect.ok && !disabled && !shifted)
          save(offer);
      }}
    >
      <h2>
        {t("إعداد اقتراح", "Prepare proposal")} · V
        {(d.requests?.at(-1)?.versions.length ?? 0) + 1}
      </h2>
      <button
        type="button"
        className="outline effectToggle"
        aria-pressed={focusMode}
        onClick={() => {
          focusOn(!focusMode);
          requestAnimationFrame(() => window.scrollTo(0, 0));
        }}
      >
        <UsersRound />
        {focusMode
          ? t("العودة إلى الحقول", "Back to fields")
          : t("مراجعة عبء الفريق", "Review workload")}
      </button>
      {request.draft && (
        <small className="draftInfo">
          <LockKeyhole />
          {t("مسودة خاصة محفوظة", "Private draft saved")} ·{" "}
          {stamp(request.draft.at)}
        </small>
      )}
      <label>
        {t("المخرج الإضافي", "New deliverable")}
        <input
          required
          maxLength={200}
          value={output}
          onChange={(e) => name(e.target.value)}
        />
      </label>
      {steps.map((a, i) => (
        <div className="scopeStep" key={i}>
          <label>
            {t("المهمة ", "Task ")}
            {i + 1}
            <input
              required
              maxLength={120}
              value={a.title}
              onChange={(e) =>
                update(
                  steps.map((b, n) =>
                    n === i ? { ...a, title: e.target.value } : b,
                  ),
                )
              }
            />
          </label>
          <label>
            {t("ساعات ", "Hours ")}
            {i + 1}
            <input
              required
              type="number"
              min=".25"
              max="24"
              step=".25"
              value={a.hours || ""}
              onChange={(e) =>
                update(
                  steps.map((b, n) =>
                    n === i ? { ...a, hours: +e.target.value } : b,
                  ),
                )
              }
            />
          </label>
          {steps.length > 1 && (
            <button
              type="button"
              aria-label={t("حذف المهمة ", "Remove task ") + (i + 1)}
              onClick={() => {
                remember(undefined);
                allocate(manual?.filter((_, n) => i !== n));
                update(steps.filter((_, n) => i !== n));
              }}
            >
              <Trash2 />
            </button>
          )}
        </div>
      ))}
      {steps.length < 6 && (
        <button
          type="button"
          className="link"
          onClick={() => {
            remember(undefined);
            if (manual) allocate([...manual, { owner, date: due }]);
            update([...steps, { title: "", hours: 1 }]);
          }}
        >
          <Plus />
          {t("إضافة مهمة", "Add task")}
        </button>
      )}
      <div className="scopeFields">
        <label>
          {t("تبدأ بعد", "Start after")}
          <select value={dep} onChange={(e) => link(+e.target.value)}>
            <option value="-1">{t("مستقلة", "Independent")}</option>
            {d.tasks.map((a, i) => (
              <option key={i} value={i}>
                {l(a.title)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("المسؤول", "Owner")}
          <select
            value={owner}
            onChange={(e) => {
              reset();
              assign(+e.target.value);
            }}
          >
            <Options items={people} />
          </select>
        </label>
        <label>
          {t("موعد التسليم", "Delivery date")}
          <input
            required
            type="date"
            min={minimum}
            value={due}
            onChange={(e) => {
              reset();
              move(e.target.value);
            }}
          />
        </label>
        <label>
          {t("التكلفة الإضافية بالريال", "Additional cost (SAR)")}
          <input
            required
            type="number"
            min={0}
            max={1000000}
            step=".01"
            value={price}
            onChange={(e) => cost(e.target.value)}
          />
        </label>
      </div>
      <label>
        {t("ملاحظة للمدير فقط", "Manager note")}
        <input
          maxLength={500}
          value={privateNote}
          onChange={(e) => note(e.target.value)}
        />
      </label>
      {due < minimum && (
        <p className="red" role="alert">
          {t("اختر موعدًا من ", "Choose a deadline from ")}
          {date(minimum, true)}
        </p>
      )}
      {due >= minimum && (
        <TeamEffect
          data={base}
          deal={d}
          offer={draft}
          slots={slots}
          assign={(next) => {
            remember({ due, manual });
            allocate(next);
          }}
        />
      )}
      {shifted && (
        <div role="alert" className="scopeWarning">
          {t(
            "تغيّر توافر الفريق. راجع الخطة من جديد.",
            "Team availability changed. Review the plan again.",
          )}
          <button
            className="outline"
            type="button"
            onClick={() => refreshPlan(s)}
          >
            {t("تحديث العبء", "Refresh workload")}
          </button>
        </div>
      )}
      {!shifted && suggestion && due >= minimum && (
        <section className="planSuggestion">
          <h3 className="line">
            <CalendarClock />
            {suggestion.due === due
              ? t("توزيع بديل بنفس الموعد", "Redistribute by the same deadline")
              : t("موعد بديل", "Alternative deadline") +
                " · " +
                date(suggestion.due)}
          </h3>
          {suggestion.slots.map((slot, i) => (
            <p key={i}>
              <strong dir="auto">
                {i + 1}. {steps[i].title || t("مهمة", "Task")}
              </strong>
              {l(people[slot.owner])} · {date(slot.date)} · {hr(steps[i].hours)}
            </p>
          ))}
          <button
            type="button"
            className="outline"
            onClick={() => {
              remember({ due, manual });
              allocate(suggestion.slots);
              move(suggestion.due);
            }}
          >
            {t("معاينة الاقتراح", "Preview suggestion")}
          </button>
        </section>
      )}
      {focusMode && effect.ok && !shifted && (
        <section className="planSuggestion fitSummary">
          <h3 className="line">
            <CheckCircle2 />
            {t("توزيع ضمن السعة", "Within capacity")}
          </h3>
          <p>
            {t("المهام", "Tasks")} · {steps.length}
          </p>
          <p>
            {t("الوقت الإضافي", "Added hours")} · {hr(increase(draft))}
          </p>
          <p>
            {t("التسليم", "Delivery")} · {date(due, true)}
          </p>
          <button
            type="button"
            className="primary"
            onClick={() => {
              focusOn(false);
              requestAnimationFrame(() =>
                document.querySelector<HTMLElement>(".storePlan")?.focus(),
              );
            }}
          >
            {t("متابعة إعداد النسخة", "Continue to proposal")}
          </button>
        </section>
      )}
      {!suggestion &&
        !effect.ok &&
        !shifted &&
        due >= minimum &&
        !slots.some((x) => x.parts) &&
        !slots.some((_, i) => distribute(base, d, draft, slots, i)?.parts) && (
          <p className="scopeWarning" role="alert">
            {t(
              "تعذّر إيجاد توزيع مناسب. راجع الساعات أو قسّم المهمة أو غيّر الموعد.",
              "No available plan found. Check hours, split a task or change the deadline.",
            )}
          </p>
        )}
      {undo && (
        <button
          type="button"
          className="link undoPlan"
          onClick={() => {
            move(undo.due);
            allocate(undo.manual);
            remember(undefined);
          }}
        >
          <Undo2 />
          {t("تراجع عن المعاينة", "Undo preview")}
        </button>
      )}
      <button
        type="button"
        className="outline storePlan"
        disabled={disabled}
        onClick={() => saveDraft(offer, price)}
      >
        <LockKeyhole />
        {t("حفظ مسودة خاصة", "Save private draft")}
      </button>
      {valid && due >= minimum && (
        <Comparison
          v={{ output, steps, price: value, due, dep, before, key: "", at: 0 }}
        />
      )}
      <div className="line wrap">
        <button
          className="primary"
          disabled={
            disabled || !valid || shifted || !effect.ok || due < minimum
          }
        >
          {t("إتاحة للعميل", "Publish to local portal")}
        </button>
        {cancel && (
          <button type="button" onClick={cancel}>
            {t("إلغاء", "Cancel")}
          </button>
        )}
      </div>
    </form>
  );
}

function ContractSummary({
  d,
  current,
  onOpen,
}: {
  d: Deal;
  current: Deal;
  onOpen: () => void;
}) {
  const { signed, approved: a, pending: p } = statement(d);
  const b = balance(revision(d) === revision(current) ? current : d);
  return (
    <section
      className="contractSummary"
      aria-label={t("ملخص العقد", "Contract summary")}
    >
      <div className="contractTotals">
        <div>
          <span>{t("الإجمالي المعتمد", "Approved total")}</span>
          <strong dir="auto" data-approved={a.cost}>
            {money(a.cost)}
          </strong>
          <small>
            {t("الأصل", "Original")} <bdi>{money(signed)}</bdi> ·{" "}
            {t("الملاحق", "Add-ons")} <bdi>{money(a.cost - signed)}</bdi>
          </small>
        </div>
        <div>
          <span>{t("المتبقي", "Outstanding")}</span>
          <strong data-balance={b.remaining}>{money(b.remaining)}</strong>
          <small>
            {t("المسجّل", "Recorded")} <bdi>{money(b.paid)}</bdi>
          </small>
        </div>
        <div>
          <span>{t("موعد التسليم", "Delivery date")}</span>
          <strong>
            {date(a.due)} {a.due.slice(0, 4)}
          </strong>
          <small>
            {t("المهام", "Tasks")} {a.tasks.length} · {t("الملاحق", "Add-ons")}{" "}
            {d.amendments?.length ?? 0}
          </small>
        </div>
      </div>
      {p ? (
        <button className="contractPending" onClick={onOpen}>
          <GitCompareArrows />
          <strong>
            {p.stale
              ? t("يلزم تحديث الاقتراح", "Proposal needs revision")
              : t("التغيير المقترح", "Proposed change")}
          </strong>
          <bdi>+ {money(p.price)}</bdi>
          {!p.stale && (
            <>
              <span>
                {t("الإجمالي عند القبول", "If approved")}{" "}
                <bdi>{money(p.cost)}</bdi>
              </span>
              <span>
                {t("مهام إضافية", "New tasks")} {p.tasks}
              </span>
              <span>
                {t("التسليم", "Delivery")} {date(p.due)} {p.due.slice(0, 4)}
              </span>
            </>
          )}
          {en ? <ChevronRight /> : <ChevronLeft />}
        </button>
      ) : (
        <div className="noPending">
          <CheckCircle2 />
          {d.requests?.length && !d.requests.at(-1)?.decision
            ? t(
                "الطلب مفتوح دون اقتراح مالي حتى الآن",
                "Request open · No proposal yet",
              )
            : t("لا تغييرات معلّقة", "No pending changes")}
        </div>
      )}
    </section>
  );
}
function ContractHistory({
  d,
  selected,
  onSelect,
}: {
  d: Deal;
  selected: number;
  onSelect: (n: number) => void;
}) {
  const { signed, entries } = statement(d);
  const [all, expand] = state(false);
  const q = latest(d)!;
  return (
    <aside className={"box contractHistory " + (all ? "all" : "")}>
      <h2 className="line">
        <History />
        {t("سجل العقد", "Contract timeline")}
      </h2>
      <div className="originalDeal">
        <div className="between">
          <strong>{t("العقد الأصلي", "Original contract")}</strong>
          <bdi>{money(signed)}</bdi>
        </div>
        <small>
          <bdi>
            Q-{d.id} / V{q.v}
          </bdi>{" "}
          · {date(d.since)} {d.since.slice(0, 4)}
        </small>
      </div>
      {!entries.length && (
        <p className="pad">
          {t(
            "سيظهر هنا كل طلب مع قراره وقيمته.",
            "Requests and decisions will appear here.",
          )}
        </p>
      )}
      {entries.length > 2 && (
        <button
          className="expandHistory"
          aria-expanded={all}
          onClick={() => expand(!all)}
        >
          <ChevronDown />
          {all
            ? t("اختصار السجل", "Show less")
            : t("كل الطلبات", "Show all requests") +
              " (" +
              entries.length +
              ")"}
        </button>
      )}
      {entries.map((row, i) => (
        <button
          key={row.number}
          aria-pressed={selected === i}
          data-request={row.number}
          className={
            "historyEntry " +
            (i < entries.length - 2 ? "earlier " : "") +
            (row.accepted === false
              ? "declinedRow"
              : row.accepted
                ? "approvedRow"
                : "pendingRow")
          }
          onClick={() => onSelect(i)}
        >
          <div className="between">
            <bdi>
              CR-{row.number}
              {row.version ? " · V" + row.version : ""}
            </bdi>
            <span>
              {row.amendment
                ? t("ملحق ", "Amendment ") + row.amendment
                : row.accepted === false
                  ? t("مرفوض", "Declined")
                  : t("مفتوح", "Open")}
            </span>
          </div>
          <strong dir="auto">{row.output}</strong>
          <div className="between">
            <small>{stamp(row.at)}</small>
            <bdi>{row.price === undefined ? "—" : money(row.price)}</bdi>
          </div>
          {row.accepted !== undefined && (
            <small>
              {row.accepted
                ? t("المعتمد بعد القرار", "Total after approval")
                : t("الإجمالي دون تغيير", "Total unchanged")}{" "}
              · <bdi>{money(row.total)}</bdi>
            </small>
          )}
        </button>
      ))}
    </aside>
  );
}

function WorkJump({ d, number }: { d: Deal; number: number }) {
  const weeks = [
    ...new Set(
      d.tasks
        .filter((x) => x.amendment === number)
        .flatMap((x) => workDates(x).map((v) => period(v, true)[0])),
    ),
  ].sort();
  return (
    <div className="line wrap">
      {weeks.map((start) => (
        <button
          className="outline"
          key={start}
          onClick={() =>
            go(
              "/workload?date=" +
                start +
                "&project=" +
                d.id +
                "&amendment=" +
                number,
            )
          }
        >
          <CalendarDays />
          {t("أسبوع الفريق", "Team week")} · {date(start)}
        </button>
      ))}
    </div>
  );
}
function TeamEffect({
  data,
  deal,
  offer,
  slots,
  assign,
}: {
  data: Data;
  deal: Deal;
  offer: Offer;
  slots: Place[];
  assign?: (slots: Place[]) => void;
}) {
  const effect = impact(data, deal, offer, slots);
  const set = (n: number, p: Place) =>
    assign?.(slots.map((x, i) => (i === n ? p : x)));
  const days = effect.rows.flatMap((x) => x.days);
  const prev = deal.tasks[offer.dep];
  const over = days.filter((c) => c.after > c.capacity);
  return (
    <section className="teamEffect">
      <div className="effectHead">
        <div className="between wrap">
          <h3 className="line">
            <UsersRound />
            {t("أثر الملحق على الفريق", "Team workload impact")}
          </h3>
          <small className="line">
            <LockKeyhole />
            {t("للمدير فقط", "Manager only")}
          </small>
        </div>
        <p>
          {t("أيام العمل المحددة", "Selected work days")} ·{" "}
          {effect.dates.map((x) => date(x)).join(" / ")}
        </p>
      </div>
      <div className="effectTable">
        <small>{t("العضو", "Member")}</small>
        <small>{t("قبل", "Before")}</small>
        <small>{t("بعد", "After")}</small>
        <small>{t("السعة", "Capacity")}</small>
        {effect.rows.map((x) => (
          <React.Fragment key={x.owner}>
            <div className="line">
              <Avatar i={x.owner} />
              <b>{l(people[x.owner])}</b>
            </div>
            <span>{hr(x.before)}</span>
            <strong
              className={x.days.some((c) => c.after > c.capacity) ? "red" : ""}
            >
              {hr(x.after)}
              {x.after > x.before && x.before > 0 && (
                <small dir="ltr">+{hr(x.after - x.before)}</small>
              )}
            </strong>
            <span className="capacityScale">
              {hr(x.capacity)}
              <span aria-hidden="true">
                <span
                  style={{
                    width:
                      Math.min(
                        100,
                        x.capacity
                          ? (x.after / x.capacity) * 100
                          : x.after
                            ? 100
                            : 0,
                      ) + "%",
                    background:
                      x.after > x.capacity ? "var(--red)" : "var(--green)",
                  }}
                />
              </span>
            </span>
          </React.Fragment>
        ))}
      </div>
      <div
        className={"effectStatus " + (effect.ok ? "" : "risk")}
        aria-live="polite"
      >
        <b className="line">
          {effect.ok ? <CheckCircle2 /> : <CircleAlert />}
          {effect.ok
            ? t("يمكن جدولة المهام", "Tasks fit the plan")
            : t("راجع التوزيع", "Review allocation")}
        </b>
        <span>
          {t("أيام تجاوز السعة حسب العضو", "Days over capacity by member")} ·{" "}
          {t("قبل", "Before")} {days.filter((c) => c.free < 0).length} ·{" "}
          {t("بعد", "After")} {over.length}
        </span>
        {over.map((c) => (
          <p key={c.date + c.owner}>
            {l(people[c.owner])} · {date(c.date)} ·{" "}
            {c.capacity
              ? hr(c.after - c.capacity) + t(" فوق السعة", " over")
              : t("لا توافر", "Unavailable")}
          </p>
        ))}
        {days
          .filter((c) => c.unknown > 0)
          .map((c) => (
            <p key={c.date + c.owner}>
              {l(people[c.owner])} · {date(c.date)} ·{" "}
              {t("مهام غير مقدّرة", "Unestimated tasks")} {c.unknown}
            </p>
          ))}
        {effect.problems.map(({ i, reason, delta }) => (
          <p key={i} className="splitReason">
            {t("المهمة ", "Task ")}
            {i + 1} ·{" "}
            {reason === "duplicate"
              ? t(
                  "اختر تاريخًا مختلفًا لكل حصة",
                  "Choose a different date for each portion",
                )
              : reason === "order"
                ? t(
                    "رتّب الحصص من الأقدم إلى الأحدث",
                    "Put work days in chronological order",
                  )
                : reason === "date"
                  ? t("أكمل تاريخ كل حصة", "Enter every work date")
                  : reason === "quarter"
                    ? t(
                        "أدخل ساعات موجبة بمضاعفات ربع ساعة",
                        "Use positive quarter-hour increments",
                      )
                    : delta > 0
                      ? hr(delta) +
                        t(
                          " لم توزّع بعد. غيّر التوافر أو الموعد.",
                          " still unallocated. Adjust availability or the deadline.",
                        )
                      : hr(-delta) + t(" فوق التقدير", " above the estimate")}
          </p>
        ))}
        {effect.invalid && !effect.problems.length && (
          <p>
            {t(
              "راجع الساعات وترتيب الأيام بين التبعية والتسليم.",
              "Check hours and work dates against the dependency and deadline.",
            )}
          </p>
        )}
      </div>
      <div className="stepPlan">
        <small>
          {prev
            ? t("بعد إكمال ", "After ") +
              l(prev.title) +
              " · " +
              date(when(prev))
            : t("بداية مستقلة", "Independent start")}{" "}
          · {t("التسليم", "Delivery")} {date(offer.due)}
        </small>
        {slots.map((slot, i) => (
          <div key={i}>
            <div className="between">
              <b dir="auto">
                {i + 1}. {offer.steps[i].title || t("مهمة", "Task")}
              </b>
              <bdi>{hr(offer.steps[i].hours)}</bdi>
            </div>
            {i > 0 && (
              <small>
                {t("بعد المهمة ", "After task ")}
                {i}
              </small>
            )}
            {assign && !slot.parts ? (
              <div className="slotControls">
                <select
                  aria-label={t("منفذ المهمة ", "Assignee ") + (i + 1)}
                  value={slot.owner}
                  onChange={(e) => set(i, { ...slot, owner: +e.target.value })}
                >
                  <Options items={people} />
                </select>
                <input
                  aria-label={t("يوم المهمة ", "Work day ") + (i + 1)}
                  type="date"
                  min={i ? slots[i - 1].date : effect.start}
                  max={offer.due}
                  value={slot.date}
                  onChange={(e) => set(i, { ...slot, date: e.target.value })}
                />
              </div>
            ) : (
              <span>
                {l(people[slot.owner])} ·{" "}
                <span className="slotRange">
                  {slot.parts?.[0].date ? date(slot.parts[0].date) + " – " : ""}
                  {slot.date ? date(slot.date) : "—"}
                </span>
              </span>
            )}
            <SplitEditor
              data={data}
              deal={deal}
              offer={offer}
              slots={slots}
              index={i}
              change={assign ? (x) => set(i, x) : undefined}
            />
          </div>
        ))}
        <small>
          {t(
            "معاينة فقط حتى اعتماد العميل. أوقات الفريق لا تظهر في البوابة.",
            "Preview only until client approval. Team schedules stay private.",
          )}
        </small>
      </div>
    </section>
  );
}

function SplitEditor({
  data,
  deal,
  offer,
  slots,
  index,
  change,
}: {
  data: Data;
  deal: Deal;
  offer: Offer;
  slots: Place[];
  index: number;
  change?: (slot: Place) => void;
}) {
  const slot = slots[index],
    { owner, parts } = slot,
    hours = offer.steps[index].hours;
  const suggested = distribute(data, deal, offer, slots, index);
  const { start, end } = splitWindow(deal, offer, slots, index);
  if (!parts)
    return change && suggested?.parts ? (
      <div className="splitHint">
        <span>
          {suggested.parts
            .map((p) => date(p.date) + " · " + hr(p.hours))
            .join(" / ")}
        </span>
        <button
          className="outline"
          type="button"
          onClick={() =>
            change({ owner, date: suggested.date, parts: suggested.parts })
          }
        >
          <GitCompareArrows />
          {t("تقسيم على الأيام", "Split across days")}
        </button>
      </div>
    ) : null;
  const effect = impact(data, deal, offer, slots);
  const assigned = parts.reduce((n, p) => n + p.hours, 0),
    left = hours - assigned;
  const write = (next: typeof parts) =>
    change?.({ owner, date: next.at(-1)!.date, parts: next });
  return (
    <div className="splitEditor">
      <div className="splitTotal">
        <strong>{t("توزيع المهمة", "Task allocation")}</strong>
        <bdi>
          {hr(assigned)} / {hr(hours)}
        </bdi>
      </div>
      <div className="splitMeter" aria-hidden="true">
        {parts.map((p, i) => (
          <span
            key={i}
            style={{
              width: Math.min(100, (100 * p.hours) / (hours || 1)) + "%",
            }}
          />
        ))}
      </div>
      <div
        role="status"
        className={left ? "red partRemaining" : "partRemaining"}
      >
        {left < 0
          ? t("زيادة ", "Excess ") + hr(-left)
          : t("المتبقي ", "Remaining ") + hr(left)}
      </div>
      {parts.map((p, i) => {
        const daily = effect.rows[owner].days.find((x) => x.date === p.date);
        const free = daily ? daily.capacity - daily.after : 0;
        return (
          <div className="partLine" key={i}>
            {change ? (
              <div className="partFields">
                <label>
                  {t("اليوم ", "Day ")}
                  {i + 1}
                  <input
                    type="date"
                    required
                    min={i ? plus(parts[i - 1].date || start, 1) : start}
                    max={
                      i < parts.length - 1
                        ? plus(parts[i + 1].date || end, -1)
                        : end
                    }
                    value={p.date}
                    onChange={(e) =>
                      write(
                        parts.map((v, n) =>
                          n === i ? { ...v, date: e.target.value } : v,
                        ),
                      )
                    }
                  />
                </label>
                <label>
                  {t("ساعات اليوم ", "Day hours ")}
                  {i + 1}
                  <input
                    type="number"
                    min=".25"
                    max="24"
                    step=".25"
                    required
                    value={p.hours || ""}
                    onChange={(e) =>
                      write(
                        parts.map((v, n) =>
                          n === i ? { ...v, hours: +e.target.value } : v,
                        ),
                      )
                    }
                  />
                </label>
              </div>
            ) : (
              <b>
                {date(p.date)} · {hr(p.hours)}
              </b>
            )}
            {daily && (
              <div className="between wrap">
                <small className={free < 0 ? "red" : ""}>
                  {t("الحمل", "Load")}{" "}
                  <bdi>
                    {daily.after} / {hr(daily.capacity)}
                  </bdi>{" "}
                  · {free < 0 ? t("تجاوز", "Over") : t("شاغر", "Free")}{" "}
                  {hr(Math.abs(free))}
                </small>
                {change && left > 0 && free >= left && !daily.unknown && (
                  <button
                    type="button"
                    className="link"
                    onClick={() =>
                      write(
                        parts.map((v, n) =>
                          i === n ? { ...v, hours: v.hours + left } : v,
                        ),
                      )
                    }
                  >
                    {t("إكمال المتبقي", "Fill remaining")}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
      {change && (
        <div className="line wrap">
          <button
            className="link"
            type="button"
            onClick={() => change({ date: offer.due, owner })}
          >
            {t("إلغاء التقسيم", "Remove split")}
          </button>
          {suggested?.parts && (
            <button
              className="outline"
              type="button"
              onClick={() =>
                change({ owner, date: suggested.date, parts: suggested.parts })
              }
            >
              {t("توزيع تلقائي", "Auto-fill")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function QuoteChanges({ diff }: { diff?: QuoteComparison }) {
  const [open, toggle] = state(false),
    [financial, filter] = state(false);
  if (!diff) return null;
  const { before, after, net, lines, fields, items, discount100, rounding100 } =
    diff;
  const signed = (n: number) =>
    (n > 0 ? "+" : n < 0 ? "−" : "") + money(Math.abs(n));
  const decimal = (n: number) =>
    (n > 0 ? "+" : n < 0 ? "−" : "") +
    new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 }).format(
      Math.abs(n) / 100,
    );
  const headings = {
    off: t("الخصم", "Discount"),
    note: t("ملاحظات للعميل", "Client notes"),
    until: t("الصلاحية", "Valid until"),
    terms: t("الشروط", "Terms"),
    bundle: t("الباقة", "Package"),
    outputs: t("المخرجات", "Deliverables"),
  };
  const value = (q: typeof before, key: (typeof fields)[number]) => {
    switch (key) {
      case "off":
        return q.off + "%";
      case "until":
        return date(q.until) + " " + q.until.slice(0, 4);
      case "terms":
        return l(q.terms) || "—";
      case "note":
        return q.note || "—";
      case "bundle":
        return q.bundle ? l(q.bundle) : "—";
      case "outputs":
        return (
          q.outputs
            .map((s) => l(s.output) + " · " + duration(s.days))
            .join("\n") || "—"
        );
    }
  };
  const item = (a: (typeof lines)[number]["before"]) =>
    a ? (
      <>
        <strong>{l(a.title)}</strong>
        <small>
          <bdi dir="ltr">
            {a.qty / 100} × <bdi>{money(a.price)}</bdi>
          </bdi>
        </small>
      </>
    ) : (
      "—"
    );
  const head = [t("السابق", "Previous"), t("الحالي", "Current")];
  const rows = financial ? lines.filter((x) => x.delta !== 0) : lines;
  const attrs = financial ? fields.filter((x) => x === "off") : fields;
  return (
    <section className="quoteChanges">
      <button
        className="diffSwitch"
        aria-expanded={open}
        aria-controls={open ? "quoteComparison" : undefined}
        onClick={() => toggle(!open)}
      >
        <GitCompareArrows />
        <span>
          <strong>{t("ما الذي تغيّر؟", "What changed?")}</strong>
          <small>
            {t("الإصدار ", "Version ")}
            {before.v} {t("مقابل ", "vs ")}
            {after.v} · {t("التغييرات ", "Changes ")}
            {lines.length + fields.length}
          </small>
        </span>
        <bdi dir="ltr">{signed(net)}</bdi>
        <ChevronDown />
      </button>
      {open && (
        <div id="quoteComparison">
          <div className="diffTotals">
            {[before, after].map((q) => (
              <div key={q.v}>
                <small>
                  {t("إجمالي الإصدار ", "Version ")}
                  {q.v}
                  {t("", " total")}
                </small>
                <strong>
                  <bdi>{money(q.amount)}</bdi>
                </strong>
              </div>
            ))}
            <div>
              <small>{t("الفرق بالهللة", "Change in halalas")}</small>
              <strong dir="ltr">{decimal(net * 100)}</strong>
            </div>
          </div>
          <details className="diffMath">
            <summary>
              {t("كيف حُسب الفرق؟", "How is the change calculated?")}
            </summary>
            <small>
              {t(
                "بالهللة، بعد تقريب مبلغ كل بند. يظهر أثر الخصم قبل تقريب الإجمالي.",
                "In halalas, after rounding each item. Discount effect precedes final rounding.",
              )}
            </small>
            {[
              [t("فرق البنود", "Items"), items * 100],
              [t("أثر الخصم", "Discount effect"), discount100],
              [t("أثر تقريب الإجمالي", "Final rounding"), rounding100],
              [t("فرق الإجمالي", "Total change"), net * 100],
            ].map(([title, n]) => (
              <div key={title} className="between">
                <span>{title}</span>
                <bdi dir="ltr">{decimal(Number(n))}</bdi>
              </div>
            ))}
          </details>
          <label className="diffFilter">
            <input
              type="checkbox"
              checked={financial}
              onChange={(e) => filter(e.target.checked)}
            />
            {t("مبالغ البنود والخصم فقط", "Item amounts and discount only")}
          </label>
          {!rows.length && !attrs.length && (
            <p className="empty">
              {financial
                ? t("لا فروق لهذا المرشح", "No matching changes")
                : t("لا تغييرات في محتوى العرض", "No changes to quote content")}
            </p>
          )}
          <div className="diffRows">
            {rows.map(({ before: a, after: b, delta }, i) => (
              <div key={i} className="diffRow">
                <div>
                  <b>
                    {!a
                      ? t("إضافة", "Added")
                      : !b
                        ? t("حذف", "Removed")
                        : t("تعديل", "Edited")}
                  </b>
                  <bdi dir="ltr">{signed(delta)}</bdi>
                </div>
                {[a, b].map((v, k) => (
                  <div key={k}>
                    <small className="diffKey">{head[k]}</small>
                    {item(v)}
                  </div>
                ))}
              </div>
            ))}
            {attrs.map((key) => (
              <div key={key} className="diffRow">
                <div>
                  <b>{headings[key]}</b>
                </div>
                {[before, after].map((q, i) => (
                  <div key={i}>
                    <small className="diffKey">{head[i]}</small>
                    <bdi dir="auto">{value(q, key)}</bdi>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <div className="line wrap diffFoot">
            <small>
              {t(
                "الكمية × سعر الوحدة · فروق البنود قبل الخصم",
                "Quantity × unit price · Item changes before discount",
              )}
            </small>
            <button
              className="link"
              onClick={(e) => {
                const sheet = e.currentTarget
                  .closest(".narrow")
                  ?.querySelector<HTMLElement>(".sheet");
                sheet?.focus({ preventScroll: true });
                sheet?.scrollIntoView({ block: "start" });
              }}
            >
              <FileText />
              {t("انتقل للعرض", "Go to quote")}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function ageUrl(
  filter: number,
  band: AgingFilter,
  client?: number,
  deal?: number,
  expanded = false,
) {
  return (
    "/billing" +
    (deal ? "/" + deal : "") +
    "?filter=" +
    filter +
    "&age=" +
    band +
    (client === undefined ? "" : "&client=" + client) +
    (expanded ? "&expanded=1" : "")
  );
}
function receiptAgingContext() {
  const params = new URLSearchParams(location.search);
  if (!params.has("age") && !params.has("filter")) return "";
  params.delete("entry");
  return "?" + params;
}
function AgeReview({
  filter,
  band,
  client,
}: {
  filter: number;
  band: AgingFilter;
  client?: number;
}) {
  const data = aging(s.deals, band);
  const expanded = new URLSearchParams(location.search).get("expanded") === "1";
  const whole =
    client === undefined || band === "all"
      ? undefined
      : aging(s.deals, "all", data.today).customers.find(
          (g) => g.client === client,
        );
  const more =
    whole?.items.filter(
      (x) =>
        !data.customers
          .find((g) => g.client === client)
          ?.items.some((y) => x.id === y.id),
    ) ?? [];
  function linkToLedger(x: (typeof more)[number]) {
    return (
      <button
        key={x.id}
        data-aged-contract={x.id}
        onClick={() => go(ageUrl(filter, band, x.client, x.id, expanded))}
      >
        <span>
          {l(x.name)}
          <small>
            <bdi>Q-{x.id}</bdi> ·{" "}
            {x.due ? date(x.due) + " " + x.due.slice(0, 4) : titles.unset}
          </small>
        </span>
        <bdi>{money(x.amount)}</bdi>
        {en ? <ChevronRight /> : <ChevronLeft />}
      </button>
    );
  }
  const titles: Record<AgingFilter, string> = {
    all: t("كل الأرصدة", "All balances"),
    late: t("إجمالي المتأخر", "All overdue"),
    old: t("31 يومًا فأكثر", "31+ days overdue"),
    mid: t("من 8 إلى 30 يومًا", "8–30 days overdue"),
    recent: t("من يوم إلى 7 أيام", "1–7 days overdue"),
    today: t("يحل اليوم", "Due today"),
    future: t("لم يحن موعده", "Not yet due"),
    unset: t("دون موعد", "No due date"),
  };
  const heading = useRef<HTMLHeadingElement>(null);
  const active = useRef<HTMLButtonElement>(null);
  const summary = useRef<HTMLHeadingElement>(null);
  const small = () => window.matchMedia("(max-width:820px)").matches;
  const selectBand = (key: AgingFilter) => {
    go(ageUrl(filter, key));
    requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>(".agingCustomers h2");
      if (small() && target) {
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: "start" });
      } else
        document
          .querySelector<HTMLElement>('[data-band="' + key + '"]')
          ?.focus({ preventScroll: true });
    });
  };
  const toggle = (who: number) => {
    history.pushState(
      {},
      "",
      ageUrl(filter, band, client === who ? undefined : who),
    );
    refresh();
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLElement>('[data-client-age="' + who + '"]')
        ?.focus({ preventScroll: true }),
    );
  };
  useEffect(() => {
    if (client !== undefined) {
      const target = active.current ?? heading.current;
      target?.focus({ preventScroll: true });
      if (small()) target?.scrollIntoView({ block: "start" });
    }
  }, [client]);
  const contracts = (n: number) => t("العقود ", "Contracts ") + n;
  const customers = (n: number) => t("العملاء ", "Clients ") + n;
  const pct = (n: number) =>
    data.all.amount ? Math.round((n * 100) / data.all.amount) : 0;
  return (
    <section className="aging">
      <Back
        text={t("المستحقات", "Receivables")}
        url={"/billing?filter=" + filter}
      />
      <div className="between wrap ageTitle">
        <h1 tabIndex={-1} ref={summary}>
          {t("أعمار المستحقات", "Receivables aging")}
        </h1>
        <small className="line">
          <CalendarDays />
          {date(data.today, true)} · {t("الرياض", "Riyadh")}
        </small>
      </div>
      <div className="ageOverview">
        {(["all", "late"] as const).map((key) => (
          <button
            key={key}
            data-band={key}
            aria-pressed={band === key}
            onClick={() => selectBand(key)}
          >
            <span>
              {key === "all" ? <Wallet /> : <Clock3 />}
              {titles[key]}
            </span>
            <bdi>{money(data[key].amount)}</bdi>
            <small>
              {contracts(data[key].count)} · {customers(data[key].clients)}
            </small>
          </button>
        ))}
      </div>
      <div className="ageLayout">
        <section className="box ageDistribution">
          <div className="between">
            <h2>{t("توزيع الرصيد", "Balance by age")}</h2>
            <small>{t("المتبقي فقط", "Outstanding only")}</small>
          </div>
          {data.segments.map((x) => (
            <button
              key={x.key}
              data-band={x.key}
              aria-pressed={band === x.key}
              data-amount={x.amount}
              onClick={() => selectBand(x.key)}
            >
              <span>{titles[x.key]}</span>
              <bdi>{money(x.amount)}</bdi>
              <span className="ageTrack">
                <i
                  style={{
                    width:
                      (x.amount
                        ? Math.max(0.6, (x.amount / data.all.amount) * 100)
                        : 0) + "%",
                  }}
                />
              </span>
              <small>
                {contracts(x.count)} ·{" "}
                <bdi>
                  {x.amount && pct(x.amount) === 0 ? "<1" : pct(x.amount)}%
                </bdi>
              </small>
            </button>
          ))}
        </section>
        <section className="box agingCustomers">
          <div className="ageListTop">
            <div className="between wrap">
              <h2 tabIndex={-1} ref={heading}>
                {titles[band]}
              </h2>
              <button
                className="link ageUp"
                onClick={() => {
                  summary.current?.focus();
                  summary.current?.scrollIntoView({ block: "start" });
                }}
              >
                {t("التوزيع", "Distribution")}
              </button>
            </div>
            <div aria-live="polite" className="between wrap">
              <small>
                {customers(data.selection.clients)} ·{" "}
                {contracts(data.selection.count)}
              </small>
              <bdi data-selected-amount={data.selection.amount}>
                {money(data.selection.amount)}
              </bdi>
            </div>
          </div>
          {client !== undefined &&
            !data.customers.some((g) => g.client === client) && (
              <p className="ageNotice" role="status">
                {t(
                  "لا رصيد لهذا العميل ضمن الاختيار الحالي.",
                  "This client has no balance in this selection.",
                )}
              </p>
            )}
          {!data.customers.length ? (
            <div className="ageBlank">
              <CheckCircle2 />
              <p>
                {!data.all.count
                  ? t("لا أرصدة متبقية", "No outstanding balances")
                  : t("لا أرصدة في هذه الشريحة", "No balances in this band")}
              </p>
              {!!data.all.count && (
                <button className="outline" onClick={() => selectBand("all")}>
                  {t("عرض كل الأرصدة", "View all balances")}
                </button>
              )}
            </div>
          ) : (
            <>
              <small className="ageHint">
                {t(
                  "من الأعلى رصيدًا · اختر عميلًا لفتح عقوده",
                  "Highest balance first · Select a client for contracts",
                )}
              </small>
              {data.customers.map((g) => (
                <div key={g.client} className="ageGroup">
                  <button
                    className="ageClient"
                    data-client-age={g.client}
                    ref={client === g.client ? active : undefined}
                    aria-expanded={client === g.client}
                    onClick={() => toggle(g.client)}
                  >
                    <Mark i={g.client} />
                    <span>
                      <strong>{l(clients[g.client])}</strong>
                      <small>
                        {contracts(g.count)}
                        {g.oldest && g.oldest > 0
                          ? " · " +
                            t(
                              "أقدم تأخر " + g.oldest + " يوم",
                              "Oldest " +
                                g.oldest +
                                (g.oldest === 1 ? " day" : " days"),
                            )
                          : ""}
                      </small>
                    </span>
                    <bdi>{money(g.amount)}</bdi>
                    <ChevronDown />
                  </button>
                  {client === g.client && (
                    <div className="ageContracts">
                      {g.items.map(linkToLedger)}
                      {!!more.length && whole && (
                        <>
                          <button
                            className="link ageAll"
                            aria-expanded={expanded}
                            onClick={() =>
                              go(
                                ageUrl(
                                  filter,
                                  band,
                                  g.client,
                                  undefined,
                                  !expanded,
                                ),
                              )
                            }
                          >
                            {expanded
                              ? t("الشريحة المحددة فقط", "Selected band only")
                              : t(
                                  "كل أرصدة العميل",
                                  "All balances for this client",
                                )}
                          </button>
                          {expanded && (
                            <>
                              <div className="ageExtra">
                                <div className="between wrap">
                                  <b>
                                    {t(
                                      "رصيد العميل الكلي",
                                      "Total client balance",
                                    )}
                                  </b>
                                  <bdi>{money(whole.amount)}</bdi>
                                </div>
                                <small>
                                  {t(
                                    "عقود خارج الشريحة",
                                    "Contracts outside this selection",
                                  )}
                                </small>
                              </div>
                              {more.map(linkToLedger)}
                            </>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </>
          )}
        </section>
      </div>
      <small className="ageFoot">
        {t(
          "عقود نشطة بأرصدة متبقية · بيانات تجريبية محلية دون إرسال تذكيرات",
          "Active contracts with outstanding balances · Local demo, no reminders sent",
        )}
      </small>
    </section>
  );
}

type DeliveryVersion = ReviewPhase["versions"][number];
function DeliveryTools({ d, version }: { d: Deal; version: DeliveryVersion }) {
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
function Deliveries() {
  const params = new URLSearchParams(location.search);
  const order = [
    "changes",
    "ready",
    "pending",
    "working",
    "waiting",
    "approved",
  ] as const;
  const next = [
    t("المدير", "Manager"),
    t("العميل", "Client"),
    t("الفريق", "Team"),
    t("المرحلة السابقة", "Previous phase"),
    t("انتهت", "Complete"),
  ];
  const choices: Record<string, [string, string[]]> = {
    client: [t("العميل", "Client"), clients.map((c) => l(c))],
    owner: [t("مسؤول المشروع", "Project owner"), people.map((p) => l(p))],
    due: [
      t("الموعد", "Due"),
      [
        t("متأخر", "Past due"),
        t("اليوم", "Today"),
        t("لاحقًا", "Later"),
        t("بلا موعد", "Unscheduled"),
      ],
    ],
    status: [t("الحالة", "Status"), order.map(phaseText)],
    next: [t("الخطوة لدى", "Next up"), next],
  };
  const rows = s.deals
    .flatMap((d) =>
      overview(d).map((a) => {
        const status = order.indexOf(a.status);
        const info = {
          client: d.client,
          owner: d.owner,
          due: !a.due ? 3 : a.due < day() ? 0 : a.due === day() ? 1 : 2,
          status,
          next: [0, 0, 1, 2, 3, 4][status],
        };
        return { d, a, info, anchor: d.id + "-" + a.number };
      }),
    )
    .filter(({ info }) =>
      Object.entries(info).every(
        ([k, v]) => !params.has(k) || params.get(k) === String(v),
      ),
    )
    .sort(
      (a, b) =>
        a.info.status - b.info.status ||
        (a.a.due ?? "").localeCompare(b.a.due ?? ""),
    );
  useLayoutEffect(() => {
    const target = document.getElementById("delivery-" + params.get("row"));
    if (target) target.focus();
    else if (history.state?.filter)
      document.getElementById("filter-" + history.state.filter)?.focus();
  }, []);
  return (
    <>
      <Back url="/projects" text={t("المشاريع", "Projects")} />
      <div className="heading">
        <div>
          <h1>
            {t("التسليمات", "Deliveries")} · {rows.length}
          </h1>
          <small>
            {t(
              "عرض الفريق حسب الإجراء التالي. يرى العميل نسخ مشروعه المنشورة فقط.",
              "Team view by next action. Clients see only their published versions.",
            )}
          </small>
        </div>
      </div>
      <div className="deliveryFilters">
        {Object.entries(choices).map(([k, [label, opts]]) => (
          <label key={k}>
            {label}
            <select
              id={"filter-" + k}
              value={params.get(k) ?? ""}
              onChange={(e) => {
                params.delete("row");
                if (e.target.value) params.set(k, e.target.value);
                else params.delete(k);
                history.pushState({ filter: k }, "", "/deliveries?" + params);
                refresh();
              }}
            >
              <option value="">{t("الكل", "All")}</option>
              {opts.map((o, i) => (
                <option key={i} value={i}>
                  {o}
                </option>
              ))}
            </select>
          </label>
        ))}
        <button className="outline" onClick={() => go("/deliveries")}>
          {t("مسح الفلاتر", "Clear filters")}
        </button>
      </div>
      {!rows.length ? (
        <Empty />
      ) : (
        <table className="deliveryGrid box">
          <thead>
            <tr>
              {[
                t("المشروع والمرحلة", "Project and phase"),
                ...Object.values(choices).map((c) => c[0]),
                t("المراجعة", "Review"),
              ].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ d, a, info, anchor }) => {
              const v = a.versions.at(-1);
              return (
                <tr key={anchor}>
                  <td>
                    <strong>{l(d.name)}</strong>
                    <small>
                      {a.number + 1} · {l(a.title)}
                    </small>
                  </td>
                  <td>{l(clients[d.client])}</td>
                  <td>{l(people[d.owner])}</td>
                  <td>{a.due ? date(a.due) : "—"}</td>
                  <td>
                    <PhaseBadge status={a.status} />
                  </td>
                  <td>
                    <small>{choices.next[0]}</small>
                    <strong>{next[info.next]}</strong>
                  </td>
                  <td>
                    <button
                      id={"delivery-" + anchor}
                      className="outline"
                      onClick={() => {
                        params.set("row", anchor);
                        const from = "/deliveries?" + params;
                        history.replaceState({}, "", from);
                        const link = new URLSearchParams({
                          review: String(a.number + 1),
                          from,
                        });
                        if (v) link.set("version", v.key);
                        go("/projects/" + d.id + "?" + link);
                      }}
                    >
                      {t("فتح", "Open")}
                      {v ? " · V" + v.version : ""}
                    </button>
                    {v && <DeliveryTools key={v.key} d={d} version={v} />}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </>
  );
}

function feedbackUrl(d: Deal, key: string) {
  const p = new URLSearchParams({ key });
  const prev = new URLSearchParams(location.search);
  if (path === "deliveries") p.set("from", "/deliveries?" + prev);
  else if (prev.get("from")?.startsWith("/deliveries?"))
    p.set("from", prev.get("from")!);
  return "/changes/" + d.id + "?" + p;
}
function ChangeReview({ d }: { d: Deal }) {
  const params = new URLSearchParams(location.search);
  const r = d.reviews?.find((x) => x.key === params.get("key"));
  const before = basis(d);
  const min = before.due > day() ? before.due : day();
  const [amount, enter] = state(""),
    [due, move] = state(min),
    [description, set] = state(r?.decision?.comment.slice(0, 500) ?? "");
  const [processing, wait] = state(false);
  if (!r || r.decision?.kind !== "changes")
    return (
      <>
        <Back url="/deliveries" />
        <Empty />
      </>
    );
  const token = revision(d),
    key = r.key,
    type = r.classification;
  const request =
    type && type !== "included"
      ? d.requests?.find((x) => x.key === type.request)
      : null;
  const open = d.requests?.at(-1);
  const current = d.reviews?.at(-1) === r && !d.archived && !d.delivery;
  const price = parseMoney(amount);
  const validPrice = price > 0 && price <= 100000000;
  const back = new URLSearchParams({
    review: String(r.phase + 1),
    version: r.key,
  });
  const from = params.get("from");
  if (from?.startsWith("/deliveries?")) back.set("from", from);
  const run = async (choice: Parameters<typeof classifyFeedback>[5]) => {
    wait(true);
    await change((x) => classifyFeedback(x, d.id, token, actor, key, choice));
    wait(false);
  };
  return (
    <section className="feedbackPage">
      <Back
        url={"/projects/" + d.id + "?" + back}
        text={t("مراجعة المرحلة", "Phase review")}
      />
      <article className="box pad">
        <small>
          {l(d.name)} · Q-{d.id} / V{r.quote} · {t("المرحلة", "Phase")}{" "}
          {r.phase + 1} · V{r.version}
        </small>
        <h1>{t("تصنيف التعديل", "Classify change")}</h1>
        <p className="feedbackQuote">{r.decision.comment}</p>
        {request ? (
          <>
            <h2>
              {t("ملحق النطاق", "Scope amendment")} · {request.number}
            </h2>
            <div className="actions">
              <button
                className="primary"
                onClick={() =>
                  go("/projects/" + d.id + "?scope=" + request.key)
                }
              >
                {t("مراجعة الملحق", "Review amendment")}
              </button>
              {request.draft && !request.versions.length && (
                <button
                  className="outline"
                  disabled={processing}
                  onClick={() => run({ cancel: request.draft!.key })}
                >
                  {t("إلغاء مسودة الملحق", "Cancel amendment draft")}
                </button>
              )}
            </div>
          </>
        ) : type === "included" ? (
          <>
            <h2>{t("ضمن الاتفاق", "Included")}</h2>
            <p>{t("لم يغيّر هذا التصنيف سعر العقد أو موعد التسليم.", "This classification did not change the price or deadline.")}</p>
            <aside className="feedbackQuote">
              <small>{t("العقد الحالي بعد الملاحق المعتمدة", "Current contract including approved amendments")}</small>
              {money(before.cost)} · {date(before.due, true)}
            </aside>
            {current && (
              <button
                className="outline"
                disabled={processing}
                onClick={() => run("undo")}
              >
                {t("تراجع عن التصنيف", "Undo classification")}
              </button>
            )}
          </>
        ) : !current ? (
          <p>{t("نسخة سابقة للقراءة فقط", "Previous version, read only")}</p>
        ) : (
          <>
            <button
              disabled={processing}
              className="primary"
              onClick={() => run("included")}
            >
              {t(
                "ضمن الاتفاق · دون تغيير السعر والموعد",
                "Included · keep price and date",
              )}
            </button>
            <hr />
            <h2>{t("اقتراح ملحق", "Propose amendment")}</h2>
            {open && !open.decision ? (
              <button
                className="link"
                onClick={() => go("/projects/" + d.id + "?scope=latest")}
              >
                {t(
                  "راجع طلب النطاق المفتوح أولًا",
                  "Review the open request first",
                )}
              </button>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  run({ description, due, price });
                }}
              >
                <label>
                  {t("وصف الطلب المرئي للعميل", "Client-visible description")}
                  <textarea
                    maxLength={500}
                    value={description}
                    onChange={(e) => set(e.target.value)}
                  />
                </label>
                <label>
                  {t(
                    "الزيادة بالريال (حتى مليون)",
                    "Additional SAR (up to 1 million)",
                  )}
                  <input
                    inputMode="decimal"
                    dir="ltr"
                    value={amount}
                    onChange={(e) => enter(e.target.value)}
                  />
                </label>
                <label>
                  {t("موعد التسليم المقترح", "Proposed delivery")}
                  <input
                    type="date"
                    min={min}
                    value={due}
                    onChange={(e) => move(e.target.value)}
                  />
                </label>
                <div className="feedbackQuote" role="status">
                  <small>{t("الحالي", "Current")}</small>
                  {money(before.cost)} · {date(before.due, true)}
                  <small>{t("بعد الموافقة", "If approved")}</small>
                  <strong>
                    {validPrice && due >= min
                      ? money(before.cost + price) + " · " + date(due, true)
                      : t(
                          "أدخل سعرًا وموعدًا صالحين",
                          "Enter a valid price and date",
                        )}
                  </strong>
                </div>
                <small>
                  {t(
                    "يظهر وصف الطلب في البوابة. تبقى تفاصيل المسودة خاصة حتى نشر الاقتراح.",
                    "Only the request description appears in the portal until the proposal is shared.",
                  )}
                </small>
                <button
                  className="outline"
                  disabled={
                    processing ||
                    !validPrice ||
                    due < min ||
                    !description.trim()
                  }
                >
                  {t("إنشاء الطلب ومسودة الملحق", "Create request and draft")}
                </button>
              </form>
            )}
          </>
        )}
      </article>
    </section>
  );
}

function HandoffPage({ d }: { d: Deal }) {
  const p = new URLSearchParams(location.search);
  const key = p.get("key") ?? "";
  const doc = handoff(d, key, Number(p.get("quote")));
  const root = "/portal/" + d.id;
  if (!doc)
    return (
      <>
        <Back url={root} text={t("بوابة العميل", "Client portal")} />
        <Empty />
      </>
    );
  return (
    <div className="narrow">
      <Back
        url={
          root +
          "?" +
          new URLSearchParams({ review: String(doc.phase + 1), version: key })
        }
        text={t("مراجعة المرحلة", "Phase review")}
      />
      <article className="sheet box pad handoff">
        <div className="between wrap">
          <bdi>
            <img className="paperMark" src="/brand/mark.svg" alt="" /> FlowDesk
            · Q-{doc.id} / V{doc.quote}
          </bdi>
          <span className="badge b3">
            <ShieldCheck />
            {t("معتمدة", "Approved")}
          </span>
        </div>
        <h1>{t("محضر استلام تجريبي", "Demo handoff record")}</h1>
        <p>
          {l(clients[doc.client])} · {l(doc.project)}
        </p>
        <div className="feedbackQuote">
          <strong>
            {t("المرحلة", "Phase")} {doc.phase + 1} ·{" "}
            {t("نسخة التسليم", "Submission")} V{doc.version}
          </strong>
          {doc.submitted !== null && (
            <small>
              {t("تاريخ العرض", "Submitted")} · {stamp(doc.submitted)}
            </small>
          )}
          <small>
            {t("تاريخ الاعتماد", "Approved on")} · {stamp(doc.approved)}
          </small>
        </div>
        <h2>{t("التسليم المعتمد", "Approved delivery")}</h2>
        <p>{doc.content}</p>
        {doc.changes && (
          <>
            <h2>{t("ما تغيّر", "Changes")}</h2>
            <p>{doc.changes}</p>
          </>
        )}
        {doc.comment && (
          <>
            <h2>{t("تعليق العميل", "Client comment")}</h2>
            <p>{doc.comment}</p>
          </>
        )}
        <small>
          {t(
            "للتجربة فقط. لا يثبت دفعًا أو استلامًا فعليًا.",
            "Simulation only. No actual payment or transfer.",
          )}
        </small>
      </article>
      <div className="sticky actions">
        <Print />
      </div>
    </div>
  );
}
