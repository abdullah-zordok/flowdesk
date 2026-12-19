import { plus } from "./schedule.ts";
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
  hr,
  Avatar,
  elapsedText,
  refresh,
  notify,
  Watch,
} from "./ui.tsx";
import React, { useState as state } from "react";
import { day, people } from "./domain.ts";
import {
  ChevronLeft,
  ChevronRight,
  LockKeyhole,
  CircleAlert,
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
import { jobs, type Job } from "./workload.ts";
import {
  timeReview,
  nextDifference,
  type Entry,
  available,
  snapshot,
  type Action,
  track,
} from "./time.ts";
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
  const filter = memberParam(q.get("member"));
  const report = React.useMemo(
    () => timeReview(s, cursor, actor, filter),
    [s, cursor, actor, filter],
  );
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
        back={
          q.get("from") === "review"
            ? "/time-review?week=" + week[0] + "&member=" + member
            : link()
        }
        reviewWeek={q.get("from") === "review" ? week : undefined}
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
      <div className="between wrap">
        <Back />
        <button
          className="outline"
          data-testid="open-time-review"
          onClick={() =>
            go(
              "/time-review?week=" +
                week[0] +
                (member >= 0 ? "&member=" + member : ""),
            )
          }
        >
          <Check />
          {t(actor ? "مراجعة الساعات" : "اعتماد الساعات", "Review hours")}
        </button>
      </div>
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
  reviewWeek,
  selected,
  owner,
}: {
  j: Job;
  member: number;
  back: string;
  reviewWeek?: string[];
  selected?: string;
  owner: number;
}) {
  const [full, showFull] = state(!selected);
  const defaultDate =
    selected && selected <= day()
      ? selected
      : reviewWeek && reviewWeek[6] < day()
        ? reviewWeek[6]
        : day();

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
        (!reviewWeek || reviewWeek.includes(e.date)) &&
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
  const token = React.useMemo(() => snapshot(s, key), [s, key]);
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
        <Back
          url={back}
          text={
            back.startsWith("/time-review")
              ? t("مراجعة الساعات", "Review hours")
              : t("مراجعة الأسبوع", "Weekly time")
          }
        />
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
            {reviewWeek
              ? date(reviewWeek[0]) +
                " – " +
                date(reviewWeek[6]) +
                " · " +
                l(people[member >= 0 ? member : task.owner])
              : full
                ? t("كل الأسابيع · خاص بالفريق", "All weeks · Team only") +
                  (member >= 0 ? " · " + l(people[member]) : "")
                : date(selected!, true) +
                  (owner >= 0 ? " · " + l(people[owner]) : "")}
            {selected && !reviewWeek && (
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
                reviewWeek
                  ? "لا قيود لهذه المهمة في الأسبوع المحدد."
                  : full
                    ? "لا توجد ساعات محفوظة لهذه المهمة."
                    : "لا قيود لهذا اليوم.",
                reviewWeek
                  ? "No entries for this task this week."
                  : full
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
