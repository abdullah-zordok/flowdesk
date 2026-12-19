import {
  type Deal,
  log,
  latest,
  clients,
  people,
  day,
  expired,
  progress,
  age,
  balance,
} from "./domain.ts";
import React, { useState as state, useRef, useLayoutEffect } from "react";
import {
  Filter,
  Dialog,
  t,
  l,
  stages,
  en,
  Mark,
  Badge,
  money,
  Avatar,
  date,
  actor,
  go,
  qstate,
  PortalButton,
  edit,
  Events,
  s,
  path,
  id,
  phaseText,
  activePhase,
  Empty,
  refresh,
  notify,
  Back,
  Header,
  PayFlag,
  TimeLink,
  Watch,
  PhaseBadge,
  DeliveryTools,
  useWorkspace,
} from "./ui.tsx";
import {
  ArrowRight,
  ArrowLeft,
  X,
  FileText,
  PenLine,
  CalendarDays,
  Layers,
  Plus,
  CircleAlert,
  Clock3,
  CalendarClock,
  Activity,
  CheckCircle2,
  RotateCcw,
  Wallet,
  Timer,
} from "lucide-react";
import { overview } from "./reviews.ts";
import { isCurrentContract } from "./aging.ts";
import { jobs, startsOn } from "./workload.ts";
import { available } from "./time.ts";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/noto-sans-arabic";
import "./style.css";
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
  const all = s.deals.filter((d) => !d.archived);
  const currentDay = day();
  const active = today ? all.filter((d) => d.stage !== 4 && d.stage !== 3) : [];
  const late = today
    ? all.filter((d) =>
        d.tasks.some((a) => a.status !== 2 && a.due < currentDay),
      )
    : [];
  const due = active.filter((d) => d.date === currentDay);
  const waiting = active.filter((d) => {
    const q = latest(d);
    return q?.state === "sent" && !expired(q);
  });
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
    const el =
      previous.current ??
      document.querySelector<HTMLButtonElement>(".record.selected");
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
            {date(currentDay, true)}
          </small>
          <h1>{title}</h1>
        </div>
        {projects && (
          <button className="primary" onClick={() => go("/deliveries")}>
            <Layers />
            {t("التسليمات", "Deliveries")}
          </button>
        )}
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
function FollowUp() {
  if (actor) return null;
  const today = day();
  const open = s.deals
    .filter(
      (a) => isCurrentContract(a) && (!a.account || a.account.due <= today),
    )
    .map((deal) => ({ deal, summary: balance(deal) }))
    .filter((row) => row.summary.remaining)
    .sort((a, b) => (a.summary.due || "").localeCompare(b.summary.due || ""));
  return open.length ? (
    <section className="box pad recent">
      <strong className="line">
        <Wallet />
        {t("متابعة المستحقات", "Receivables to review")}
      </strong>
      {open.map(({ deal: a, summary }) => (
        <button
          key={a.id}
          className="wide"
          onClick={() => go("/billing/" + a.id)}
        >
          <span className="grow">{l(a.name)}</span>
          <PayFlag data={summary} />
          <bdi>{money(summary.remaining)}</bdi>
        </button>
      ))}
    </section>
  ) : null;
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
  const today = day();
  const rows = s.deals
    .flatMap((d) =>
      overview(d).map((a) => {
        const status = order.indexOf(a.status);
        const info = {
          client: d.client,
          owner: d.owner,
          due: !a.due ? 3 : a.due < today ? 0 : a.due === today ? 1 : 2,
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

// Dashboard and delivery queue stay synchronous. Load the other views only on demand.
function lazyPage<P extends object>(
  getPage: () => Promise<React.ComponentType<P>>,
) {
  // Cache code, never props or workspace data. A late resolution must not change
  // the current route, and a second visit can render synchronously.
  let loaded: React.ComponentType<P> | undefined;
  let pending: Promise<React.ComponentType<P>> | undefined;
  return function DeferredPage(props: P) {
    const Page = loaded;
    useLayoutEffect(() => {
      if (Page) return;
      let mounted = true;
      pending ??= getPage().catch(() => LoadFailure);
      pending.then((view) => {
        loaded = view;
        if (mounted) refresh();
      });
      return () => {
        mounted = false;
      };
    }, [Page]);
    return Page ? (
      <Page {...props} />
    ) : (
      <p data-loading role="status">
        {t("جارٍ التحميل…", "Loading…")}
      </p>
    );
  };
}
function LoadFailure() {
  return (
    <section className="box pad" role="alert">
      <p>
        {t(
          "تعذّر تحميل الصفحة. تحقق من الاتصال وأعد المحاولة.",
          "Page unavailable. Check your connection and try again.",
        )}
      </p>
      <button className="primary" onClick={() => location.reload()}>
        {t("إعادة المحاولة", "Retry")}
      </button>
    </section>
  );
}
const DealForm = lazyPage(() =>
  import("./customers.tsx").then((m) => m.DealForm),
);
const Clients = lazyPage(() =>
  import("./customers.tsx").then((m) => m.Clients),
);
const TimeReview = lazyPage(() =>
  import("./timeReview.tsx").then((m) => m.TimeReview),
);
const Reports = lazyPage(() => import("./reports.tsx").then((m) => m.Reports));
const Portal = lazyPage(() => import("./commercial.tsx").then((m) => m.Portal));
const TimePage = lazyPage(() =>
  import("./timePage.tsx").then((m) => m.TimePage),
);
const Workload = lazyPage(() =>
  import("./planning.tsx").then((m) => m.Workload),
);
const CalendarPage = lazyPage(() =>
  import("./planning.tsx").then((m) => m.CalendarPage),
);
const ScopePage = lazyPage(() =>
  import("./amendments.tsx").then((m) => m.ScopePage),
);
const HandoffPage = lazyPage(() =>
  import("./projects.tsx").then((m) => m.HandoffPage),
);
const Team = lazyPage(() => import("./projects.tsx").then((m) => m.Team));
const Project = lazyPage(() => import("./projects.tsx").then((m) => m.Project));
const ReviewPage = lazyPage(() =>
  import("./projects.tsx").then((m) => m.ReviewPage),
);
const QuotePage = lazyPage(() =>
  import("./commercial.tsx").then((m) => m.QuotePage),
);
const Catalog = lazyPage(() =>
  import("./commercial.tsx").then((m) => m.Catalog),
);
const Billing = lazyPage(() => import("./billing.tsx").then((m) => m.Billing));
const ReceiptPage = lazyPage(() =>
  import("./billing.tsx").then((m) => m.ReceiptPage),
);
const ChangeReview = lazyPage(() =>
  import("./amendments.tsx").then((m) => m.ChangeReview),
);

function App() {
  const { message, msg, failed, load, reset, ask, resetSample, guest, d } =
    useWorkspace();
  const route = location.pathname + location.search;
  const lastRoute = useRef(route);
  // Deferred pages commit in a second render. Wait for the actual focus target.
  useLayoutEffect(() => {
    if (lastRoute.current === route) return;
    const main = document.querySelector("main");
    if (!main || !s || failed || main.querySelector("[data-loading]")) return;
    lastRoute.current = route;
    const targeted = ["reports", "receipt", "pipeline", "billing"].includes(
      path,
    );
    if (!targeted || main.querySelector(".aging")) return;
    let destination: HTMLElement | null = null;
    if (path === "reports") {
      destination =
        Array.from(main.querySelectorAll<HTMLElement>("[data-report]")).find(
          (el) => el.dataset.report === history.state?.reportSource,
        ) ?? null;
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
  });
  const review = new URLSearchParams(location.search).get("review");
  const reviewing =
    review !== null &&
    (path === "portal" || path === "projects") &&
    d?.stage === 3;
  const page =
    path === "handoff" ? (
      d ? (
        <HandoffPage d={d} />
      ) : (
        <Empty />
      )
    ) : new URLSearchParams(location.search).has("scope") &&
      d?.stage === 3 &&
      (guest || path === "projects") ? (
      <ScopePage d={d} guest={guest} />
    ) : reviewing ? (
      <ReviewPage d={d} guest={guest} index={Number(review) - 1} />
    ) : path === "changes" && !actor && d?.stage === 3 ? (
      <ChangeReview d={d} />
    ) : path === "deliveries" ? (
      <Deliveries />
    ) : path === "receipt" && d?.account && !actor ? (
      <ReceiptPage d={d} />
    ) : path === "catalog" ? (
      <Catalog />
    ) : path === "billing" && !actor ? (
      <Billing />
    ) : path === "time-review" ? (
      <TimeReview />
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
        <div
          role={message.error ? "alert" : "status"}
          aria-atomic="true"
          className={
            "statusLine " + (message.error ? "saveError" : msg ? "saved" : "")
          }
        >
          {msg ? (
            <>
              {message.error ? (
                <CircleAlert aria-hidden="true" />
              ) : (
                <CheckCircle2 aria-hidden="true" />
              )}
              {msg}
            </>
          ) : (
            <small>{t("بيانات تجريبية محلية", "Local demo data")}</small>
          )}
        </div>
        {!guest && !actor && <div id="workspaceCloud" />}
      </div>
      <main
        onClickCapture={
          path === "reports"
            ? (event) => {
                const source = (event.target as Element).closest<HTMLElement>(
                  "[data-report]",
                );
                if (source)
                  history.replaceState(
                    { ...history.state, reportSource: source.dataset.report },
                    "",
                  );
              }
            : undefined
        }
        key={
          location.pathname +
          (reviewing
            ? String(review)
            : path === "time" &&
                !new URLSearchParams(location.search).has("task")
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
                await resetSample();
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
if (location.pathname === "/") history.replaceState({}, "", "/today");
createRoot(document.getElementById("root")!).render(<App />);
