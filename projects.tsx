import {
  type Deal,
  type Task,
  day,
  updateTask,
  log,
  people,
  portal,
  clients,
} from "./domain.ts";
import React, { useState as state } from "react";
import {
  s,
  Dialog,
  t,
  TimeLink,
  change,
  find,
  l,
  Options,
  date,
  hr,
  go,
  edit,
  actor,
  statuses,
  Empty,
  Back,
  id,
  PortalButton,
  Progress,
  ReviewStrip,
  ScopeLink,
  WorkLink,
  setRole,
  Avatar,
  activePhase,
  refresh,
  reviewPath,
  phaseText,
  DeliveryTools,
  PhaseBadge,
  stamp,
  Print,
} from "./ui.tsx";
import {
  frozen,
  overview,
  type ReviewPhase,
  publishVersion,
  reviewVersion,
  handoff,
} from "./reviews.ts";
import {
  Check,
  PenLine,
  Wallet,
  FileText,
  CalendarRange,
  Plus,
  ArrowUpRight,
  CircleAlert,
  LockKeyhole,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Layers,
  ChevronLeft as PhaseArrow,
  CalendarDays,
  FileCheck2,
  GitCompareArrows,
  MessageSquareText,
  History,
  Send,
} from "lucide-react";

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
export function Project({ d }: { d: Deal }) {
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
export function Team() {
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
export function ReviewPage({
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
  const back =
    !guest && params.get("from")?.startsWith("/deliveries?")
      ? params.get("from")
      : null;
  const pin = params.get("version") ?? "";
  const [decision, act] = state<{
    key: string;
    version: number;
    kind: "approved" | "changes";
  } | null>(null);
  function choose(key: string) {
    if (key) params.set("version", key);
    else params.delete("version");
    history.replaceState(history.state, "", location.pathname + "?" + params);
    refresh();
  }
  const last = a.versions.at(-1),
    selected = a.versions.find((x) => x.key === pin) ?? last;
  const previous = selected ? a.versions[selected.version - 2] : undefined;
  if (
    params.has("version") &&
    !a.versions.some((v) => v.key === params.get("version"))
  )
    return (
      <>
        <Back url={back || reviewPath(guest)} text={t("رجوع", "Back")} />
        <Empty />
      </>
    );
  const note = guest
    ? undefined
    : d.reviews?.find((r) => r.key === selected?.key)?.privateNote;
  const next = rows[a.number + 1],
    count = rows.filter((x) => x.status === "approved").length;
  const handle = (n: number) =>
    go(
      reviewPath(guest, n) + (back ? "&from=" + encodeURIComponent(back) : ""),
    );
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
            back
              ? t("التسليمات", "Deliveries")
              : guest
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
          {!guest && selected && (
            <DeliveryTools key={selected.key} d={d} version={selected} />
          )}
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
              {selected?.decision?.kind === "approved" && (
                <button
                  className="outline handoffLink"
                  onClick={() =>
                    go(
                      "/handoff/" +
                        d.id +
                        "?" +
                        new URLSearchParams({
                          key: selected.key,
                          quote: String(selected.quote),
                        }),
                    )
                  }
                >
                  <FileCheck2 />
                  {t("محضر الاستلام", "Handoff record")} · V{selected.version}
                </button>
              )}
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
export function HandoffPage({ d }: { d: Deal }) {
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
