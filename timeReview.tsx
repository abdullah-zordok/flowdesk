import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import {
  actor,
  Avatar,
  Back,
  date,
  Dialog,
  elapsedText,
  en,
  go,
  l,
  s,
  stamp,
  t,
  Watch,
} from "./ui.tsx";
import { day, people } from "./domain.ts";
import { plus } from "./schedule.ts";
import { transact } from "./store.ts";
import {
  decideWeek,
  readApproval,
  reviewDate,
  status,
  weekSummaries,
  type Approval,
  type Summary,
} from "./weekApproval.ts";
import "./timeReview.css";

function read(row: Summary) {
  try {
    return readApproval(localStorage.getItem(row.storageKey));
  } catch {
    return undefined;
  }
}
function stateText(phase: ReturnType<typeof status>) {
  return {
    empty: t("لا بيانات", "No data"),
    open: t("بانتظار المراجعة", "Open"),
    approved: t("معتمد", "Approved"),
    reopened: t("أعيد فتحه", "Reopened"),
    changed: t("تغيّر بعد الاعتماد", "Needs review"),
  }[phase];
}
function delta(n: number) {
  return (n > 0 ? "+" : n < 0 ? "−" : "") + elapsedText(n);
}
function periodLabel(iso: string) {
  return date(iso) + " " + iso.slice(0, 4);
}
type Confirmation = {
  row: Summary;
  saved: Approval | null;
  action: "approve" | "reopen";
};
export function TimeReview() {
  const q = new URLSearchParams(location.search);
  const cursor = reviewDate(q.get("week"));
  const team = useMemo(
    () => weekSummaries(s, cursor, actor),
    [s, cursor, actor],
  );
  const row =
    team.find((r) => String(r.member) === q.get("member")) ??
    team.find((r) => r.logged) ??
    team.find((r) => r.timer) ??
    team.find((r) => r.rows.length) ??
    team[0];
  const { member, week, logged, planned, unknown, timer } = row;
  const [picking, pick] = useState(false);
  const [version, reload] = useState(0);
  const [confirm, ask] = useState<Confirmation | null>(null);
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const approvals = useMemo(() => team.map(read), [team, version]);
  const label = (r: Summary, i: number) =>
    approvals[i] === undefined
      ? t("القرار غير متاح", "Status unavailable")
      : stateText(status(r, approvals[i]));
  const saved = approvals[team.indexOf(row)];
  const phase = status(row, saved ?? null);
  const back = "/time?week=" + week[0] + "&member=" + member;
  const route = (v: string, who = member) =>
    "/time-review?week=" + v + "&member=" + who;
  useEffect(() => {
    function sync(e: StorageEvent) {
      if (!e.key || team.some((x) => x.storageKey === e.key))
        reload((x) => x + 1);
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [team]);
  useEffect(() => {
    if (
      !q.has("member") ||
      !q.has("week") ||
      q.get("member") !== String(member) ||
      cursor !== q.get("week")
    )
      history.replaceState(history.state, "", route(cursor));
  }, [cursor, member]);
  async function save(c: Confirmation) {
    if (busy) return;
    wait(true);
    try {
      const commit = async () => {
        const fresh = await transact();
        const current = read(c.row);
        if (current === undefined) throw Error("storage");
        const next = decideWeek(
          fresh,
          actor,
          c.row,
          c.saved,
          current,
          c.action,
        );
        localStorage.setItem(c.row.storageKey, JSON.stringify(next));
      };
      if (navigator.locks)
        await navigator.locks.request(c.row.storageKey, commit);
      else await commit();
      fail("");
    } catch (e) {
      fail(
        e instanceof Error && e.message === "conflict"
          ? t(
              "تغيّر السجل. راجع الملخص المحدّث قبل التأكيد.",
              "The record changed. Review the updated summary before confirming.",
            )
          : t(
              "تعذر حفظ القرار على الجهاز. تحقق من التخزين وأعد المحاولة.",
              "Could not save on this device. Check storage and try again.",
            ),
      );
    } finally {
      reload((x) => x + 1);
      wait(false);
      ask(null);
    }
  }
  const Prev = en ? ChevronLeft : ChevronRight,
    Next = en ? ChevronRight : ChevronLeft;
  const diff = logged - planned;
  const heading = t("مراجعة الساعات", "Review hours");
  const approve = t("اعتماد الأسبوع", "Approve week"),
    reopen = t("إعادة فتح", "Reopen");
  const open = (key: string) =>
    go(back + "&task=" + encodeURIComponent(key) + "&from=review");
  const max = Math.max(...row.days.flatMap((d) => [d.logged, d.planned]), 1);
  const changeWeek = (value: string) => {
    if (value) go(route(value));
  };
  const barrier = saved === undefined;
  return (
    <section
      className="weekReview"
      data-testid="week-review"
      data-review-state={barrier ? "unavailable" : phase}
    >
      <Back url={back} text={t("مراجعة الأسبوع", "Weekly time")} />
      <div className="wrHeading">
        <div>
          <h1>{heading}</h1>
          <small>
            {t(
              "من الأحد إلى السبت · توقيت الرياض",
              "Sunday to Saturday · Riyadh time",
            )}
          </small>
        </div>
        <div className="wrPick">
          <button
            className="outline"
            aria-label={t("الأسبوع السابق", "Previous week")}
            disabled={week[0] < "2000-01-08"}
            onClick={() => changeWeek(plus(week[0], -7))}
          >
            <Prev />
          </button>
          <button className="wrRange" onClick={() => pick(true)}>
            <CalendarDays />
            <span>
              {week[0].slice(0, 4) === week[6].slice(0, 4)
                ? date(week[0])
                : periodLabel(week[0])}{" "}
              – {periodLabel(week[6])}
            </span>
          </button>
          <button
            className="outline"
            aria-label={t("الأسبوع التالي", "Next week")}
            disabled={week[6] >= "2099-12-31"}
            onClick={() => changeWeek(plus(week[0], 7))}
          >
            <Next />
          </button>
          <button className="link" onClick={() => changeWeek(day())}>
            {t("اليوم", "Today")}
          </button>
        </div>
      </div>
      <div className="wrLayout">
        <aside className="wrRoster">
          <h2>{t("ساعات الفريق", "Team hours")}</h2>
          {team.map((r, i) => (
            <button
              key={r.member}
              aria-pressed={r === row}
              onClick={() => go(route(cursor, r.member))}
            >
              <Avatar i={r.member} />
              <span>
                {l(people[r.member])}
                <small>{label(r, i)}</small>
              </span>
              <bdi dir="ltr">{elapsedText(r.logged)}</bdi>
            </button>
          ))}
        </aside>
        <div className="wrContent">
          <select
            className="wrMember"
            aria-label={t("عضو الفريق", "Team member")}
            disabled={!!actor}
            value={member}
            onChange={(e) => go(route(cursor, +e.target.value))}
          >
            {team.map((r, i) => (
              <option key={r.member} value={r.member}>
                {l(people[r.member])} · {label(r, i)}
              </option>
            ))}
          </select>
          <article className="box wrPanel">
            <div className="between wrap">
              <h2 className="line">
                <Avatar i={member} />
                {l(people[member])}
              </h2>
              <span
                role="status"
                className={
                  "badge " +
                  (phase === "approved"
                    ? "b3"
                    : phase === "changed"
                      ? "b4"
                      : "b1")
                }
              >
                {phase === "approved" && <CheckCircle2 />}
                {barrier
                  ? t("القرار غير متاح", "Status unavailable")
                  : stateText(phase)}
              </span>
            </div>
            <div className="wrTotals">
              <div>
                <small>{t("المخطط", "Planned")}</small>
                <bdi dir="ltr" data-testid="planned">
                  {elapsedText(planned)}
                </bdi>
              </div>
              <div>
                <small>{t("المسجّل", "Logged")}</small>
                <bdi dir="ltr" data-testid="logged">
                  {elapsedText(logged)}
                </bdi>
              </div>
              <div>
                <small>{t("الفرق", "Variance")}</small>
                <bdi dir="ltr" data-testid="variance">
                  {row.rows.length && planned ? delta(diff) : "—"}
                </bdi>
              </div>
            </div>
            {unknown > 0 && (
              <small>
                {t("مهام بلا تقدير", "Unestimated tasks")} · {unknown} —{" "}
                {t(
                  "المقارنة مع الساعات المخططة المعروفة فقط.",
                  "Compared against known estimates only.",
                )}
              </small>
            )}
            {!!row.rows.length && (
              <div className="wrBars">
                {row.days.map((d) => (
                  <div
                    key={d.date}
                    role="img"
                    aria-label={
                      date(d.date, true) +
                      " · " +
                      t("المخطط", "Planned") +
                      " " +
                      elapsedText(d.planned) +
                      " · " +
                      t("المسجّل", "Logged") +
                      " " +
                      elapsedText(d.logged)
                    }
                  >
                    <span>{date(d.date)}</span>
                    <span className="wrDay">{Number(d.date.slice(-2))}</span>
                    <div className="wrTracks" aria-hidden="true">
                      <i style={{ height: (100 * d.planned) / max + "%" }} />
                      <i style={{ height: (100 * d.logged) / max + "%" }} />
                    </div>
                    <bdi dir="ltr">{elapsedText(d.logged).slice(0, -3)}</bdi>
                  </div>
                ))}
              </div>
            )}
            {timer && (
              <button
                className="wrTimer"
                data-testid="pending-timer"
                onClick={() => open(timer.key)}
              >
                <Clock3 />
                <span>
                  {timer.started === null
                    ? t("مؤقت متوقف مؤقتًا", "Paused timer")
                    : t("مؤقت جارٍ", "Running timer")}{" "}
                  · {date(timer.date)}
                  <small>
                    {t(
                      "غير محسوب حتى إنهائه وحفظه",
                      "Excluded until stopped and saved",
                    )}
                  </small>
                </span>
                <Watch r={timer} />
                <Next />
              </button>
            )}
            {barrier || error ? (
              <p role="alert" className="red">
                {error ||
                  t(
                    "تعذرت قراءة قرار الجهاز. تحقق من التخزين المحلي.",
                    "Cannot read approval. Check local storage.",
                  )}
              </p>
            ) : null}
            {saved && (
              <p className="wrAudit">
                {t("آخر اعتماد", "Last approval")} · {stamp(saved.approvedAt)}
                {phase === "changed" && (
                  <strong>
                    {t(
                      "تغيّر التوزيع أو السجل. راجع المهام مجددًا.",
                      "Plan or entries changed. Check the tasks again.",
                    )}{" "}
                    {t("المسجّل سابقًا", "Previously logged")}{" "}
                    <bdi dir="ltr">{elapsedText(saved.logged)}</bdi>
                  </strong>
                )}
                {phase === "reopened" && (
                  <strong>
                    {t("أعيد فتحه", "Reopened")} · {stamp(saved.reopenedAt!)}
                  </strong>
                )}
              </p>
            )}
            <div className="wrDecision">
              <small>
                {actor
                  ? t(
                      "للقراءة فقط. يعتمد المدير الساعات.",
                      "Read only. Managers approve hours.",
                    )
                  : !logged
                    ? t(
                        "الاعتماد متاح بعد حفظ قيد وقت.",
                        "Save a time entry to enable approval.",
                      )
                    : t(
                        "اعتماد محلي فقط، لا يغيّر الفواتير أو المواعيد.",
                        "Device only. No billing or deadline changes.",
                      )}
              </small>
              {!actor && !barrier && (
                <div className="actions">
                  {saved && phase !== "reopened" && (
                    <button
                      className="outline"
                      disabled={busy}
                      onClick={() => ask({ row, saved, action: "reopen" })}
                    >
                      <RotateCcw />
                      {reopen}
                    </button>
                  )}
                  {phase !== "approved" && (
                    <button
                      className="primary"
                      data-testid="approve-week"
                      disabled={!logged || busy}
                      onClick={() =>
                        ask({ row, saved: saved ?? null, action: "approve" })
                      }
                    >
                      <ShieldCheck />
                      {approve}
                    </button>
                  )}
                </div>
              )}
            </div>
          </article>
          <h2>
            {t("تفاصيل المهام", "Task details")} · {row.rows.length}
          </h2>
          {row.rows.length ? (
            <div className="box wrTasks">
              {row.rows.map((r) => (
                <button
                  key={r.j.key}
                  data-week-task={r.j.key}
                  onClick={() => open(r.j.key)}
                >
                  <span>
                    <strong>{l(r.j.task.title)}</strong>
                    <small>
                      {l(r.j.project)} ·{" "}
                      {row.datesByTask
                        .get(r.j.key)
                        ?.map((v) => date(v))
                        .join(" / ")}
                    </small>
                  </span>
                  <span>
                    <small>{t("المخطط", "Planned")}</small>
                    {r.estimate !== undefined ? (
                      <bdi dir="ltr">{elapsedText(r.estimate)}</bdi>
                    ) : r.planned ? (
                      t("بلا تقدير", "Unknown")
                    ) : (
                      t("خارج الخطة", "Unplanned")
                    )}
                  </span>
                  <span>
                    <small>{t("المسجّل", "Logged")}</small>
                    <bdi dir="ltr">{elapsedText(r.actual)}</bdi>
                  </span>
                  <span
                    className={
                      r.estimate !== undefined && r.actual > r.estimate
                        ? "red"
                        : ""
                    }
                  >
                    <small>{t("الفرق", "Variance")}</small>
                    <bdi dir="ltr">
                      {r.estimate === undefined
                        ? "—"
                        : delta(r.actual - r.estimate)}
                    </bdi>
                  </span>
                  <Next />
                </button>
              ))}
            </div>
          ) : (
            <div className="box pad">
              <strong>
                {t(
                  "لا مهام أو قيود لهذا العضو في هذا الأسبوع.",
                  "No tasks or entries for this member this week.",
                )}
              </strong>
              <p>
                {t(
                  "جرّب أسبوعًا آخر أو افتح سجل الوقت.",
                  "Try another week or open the time log.",
                )}
              </p>
              <button className="link" onClick={() => go(back)}>
                {t("سجل الوقت", "Time log")}
              </button>
            </div>
          )}
        </div>
      </div>
      {picking && (
        <Dialog
          title={t("اختيار الأسبوع", "Choose week")}
          close={() => pick(false)}
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const value = new FormData(event.currentTarget).get("anchor");
              if (typeof value === "string") {
                pick(false);
                changeWeek(value);
              }
            }}
          >
            <label>
              {t("اختر يومًا من الأسبوع", "Pick a date in the week")}
              <input
                name="anchor"
                required
                type="date"
                min="2000-01-02"
                max="2099-12-31"
                defaultValue={cursor}
              />
            </label>
            <button className="primary">{t("عرض الأسبوع", "Show week")}</button>
          </form>
        </Dialog>
      )}
      {confirm && (
        <Dialog
          title={confirm.action === "approve" ? approve : reopen}
          close={() => ask(null)}
        >
          <p>
            {l(people[member])} · {periodLabel(week[0])} –{" "}
            {periodLabel(week[6])}
          </p>
          <p>
            {t("المسجّل المكتمل", "Saved time")} ·{" "}
            <bdi dir="ltr">{elapsedText(confirm.row.logged)}</bdi>
          </p>
          <p>
            {confirm.action === "approve"
              ? t(
                  "يُحفظ الملخص على هذا الجهاز دون المؤقتات المفتوحة.",
                  "Save this summary on this device, excluding open timers.",
                )
              : t(
                  "يعود الأسبوع للمراجعة دون حذف قيود الوقت.",
                  "Return to review without deleting any time entries.",
                )}
          </p>
          <div className="actions">
            <button
              disabled={busy}
              className="primary"
              onClick={() => save(confirm)}
            >
              {t("تأكيد", "Confirm")}
            </button>
            <button className="outline" onClick={() => ask(null)}>
              {t("إلغاء", "Cancel")}
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
