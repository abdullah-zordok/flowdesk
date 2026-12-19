import {
  type Deal,
  make,
  transition,
  log,
  latest,
  clients,
  people,
  day,
  expired,
  progress,
  contacts,
  age,
  balance,
} from "./domain.ts";
import React, {
  useState as state,
  useRef,
  useEffect,
  useLayoutEffect,
} from "react";
import {
  Dialog,
  t,
  change,
  find,
  l,
  Options,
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
  locale,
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
  Search,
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
        const target =
          box.height <= height ? box : textarea.getBoundingClientRect();
        const delta =
          target.top < top
            ? target.top - top
            : Math.min(
                target.top - top,
                Math.max(0, target.bottom - top - height),
              );
        if (Math.abs(delta) > 1)
          window.scrollBy({ top: delta, behavior: "instant" });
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
    [feedback, setFeedback] = state<
      Record<number, "saving" | "saved" | "error" | "">
    >({}),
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
        [clients[i], contacts[i]]
          .flat()
          .join(" ")
          .toLowerCase()
          .includes(search) &&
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
            <button
              className="clearClients link"
              onClick={() => {
                set("");
                assign(-1);
                document
                  .querySelector<HTMLInputElement>(".clientTools input")
                  ?.focus();
              }}
            >
              <X />
              {t("مسح الفلاتر", "Clear filters")}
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
                window.history.replaceState(
                  { ...window.history.state, client: i },
                  "",
                );
              }}
            >
              <Mark i={i} />
              <span className="clientIdentity">
                <strong>{name}</strong>
                <small>{l(contacts[i])}</small>
              </span>
            </button>
          ))}
        </section>
        <section
          id="clientProfile"
          className="box pad clientProfile"
          aria-label={l(clients[c])}
        >
          {!list.some((a) => a.i === c) && (
            <div className="outsideResults line" role="status">
              <CircleAlert />
              {t(
                "الملف المفتوح خارج نتائج البحث",
                "Open profile outside results",
              )}{" "}
              · {l(clients[c])}
            </div>
          )}
          <div className="between wrap">
            <div className="line">
              <Mark i={c} />
              <div>
                <h2 ref={profileTitle} tabIndex={-1}>
                  {l(clients[c])}
                </h2>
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
                <p key={i} dir="auto">
                  {a}
                </p>
              ))}
              {!actor && (
                <form
                  key={c}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!note.trim() || locks.current.has(c)) return;
                    const actions =
                      e.currentTarget.querySelector(".noteActions");
                    const fromButton =
                      document.activeElement ===
                      e.currentTarget.querySelector("button");
                    locks.current.add(c);
                    setFeedback((current) => ({ ...current, [c]: "saving" }));
                    const saved = await change(
                      (data) => {
                        data.notes[c].push(note.trim());
                        log(data, deals[0].id, [
                          "سُجل تواصل",
                          "Contact logged",
                        ]);
                      },
                      undefined,
                      true,
                    );
                    locks.current.delete(c);
                    if (saved)
                      setDrafts((current) => ({ ...current, [c]: "" }));
                    setFeedback((current) => ({
                      ...current,
                      [c]: saved ? "saved" : "error",
                    }));
                    requestAnimationFrame(() => {
                      if (!actions?.isConnected) return;
                      if (
                        fromButton &&
                        document.activeElement === document.body
                      ) {
                        actions
                          .querySelector<HTMLElement>("[role=status]")
                          ?.focus({ preventScroll: true });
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
                    placeholder={t(
                      "اكتب ملاحظة للفريق",
                      "Write a note for the team",
                    )}
                    value={note}
                    onChange={(e) => write(e.target.value)}
                  />
                  <div className="noteActions between wrap">
                    <small
                      role="status"
                      tabIndex={-1}
                      className={feedback[c] === "error" ? "red" : ""}
                    >
                      {feedback[c] === "error"
                        ? t(
                            "تعذّر الحفظ. حاول مجددًا.",
                            "Save failed. Try again.",
                          )
                        : feedback[c] === "saved"
                          ? t(
                              "حُفظت الملاحظة على الجهاز",
                              "Note saved on device",
                            )
                          : note.trim()
                            ? t("مسودة غير محفوظة", "Unsaved draft")
                            : ""}
                    </small>
                    <button
                      disabled={busy || !note.trim()}
                      className={note.trim() ? "primary" : "outline"}
                    >
                      {busy
                        ? t("جارٍ الحفظ", "Saving")
                        : t("حفظ الملاحظة", "Save note")}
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
const Reports = lazyPage(() => import("./reports.tsx").then((m) => m.Reports));
const Portal = lazyPage(() => import("./commercial.tsx").then((m) => m.Portal));
const TimePage = lazyPage(() =>
  import("./planning.tsx").then((m) => m.TimePage),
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
