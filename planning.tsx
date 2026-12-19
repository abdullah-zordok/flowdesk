import {
  slots,
  type Slot,
  period,
  month,
  plus,
  calendarFile,
  reschedule,
  conflict,
} from "./schedule.ts";
import {
  s,
  locale,
  date,
  l,
  en,
  Back,
  t,
  WorkLink,
  Options,
  change,
  actor,
  Empty,
  go,
  find,
  Dialog,
  hr,
  TimeLink,
  Avatar,
  elapsedText,
  refresh,
  notify,
  Watch,
} from "./ui.tsx";
import React, { useState as state } from "react";
import { day, planningStart, people, type Data } from "./domain.ts";
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Download,
  ExternalLink,
  LockKeyhole,
  CalendarClock,
  Clock3,
  UsersRound,
  CircleAlert,
  Undo2,
  Activity,
  GitCompareArrows,
  PenLine,
  Check,
  CalendarDays,
  FolderKanban,
  Timer,
  Play,
  Pause,
  Square,
  Trash2,
} from "lucide-react";
import {
  cell,
  type Place,
  type Restore,
  jobs,
  revert,
  type Job,
  stamp as planStamp,
  type Change,
  commit,
  obstacle,
  portionHours,
  suggest,
  reviewDay,
  type Shift,
  shiftBounds,
  suggestShift,
  previewShift,
} from "./workload.ts";
import {
  timeReview,
  nextDifference,
  type Entry,
  available,
  snapshot,
  type Action,
  track,
} from "./time.ts";

export function CalendarPage() {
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
type Bucket = ReturnType<typeof cell>;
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
export function Workload() {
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
export function TimePage() {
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
    const ok = await change(
      (data) => track(data, key, actor, expected, a),
      undefined,
      true,
    );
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
