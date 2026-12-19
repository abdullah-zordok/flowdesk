import React, { useState as state, useEffect } from "react";
import { s, t, Progress, go, l, Badge, Events, Empty } from "./ui.tsx";
import { age, day, type Deal } from "./domain.ts";
import { CircleAlert, ExternalLink } from "lucide-react";

export function Reports() {
  const [deal, set] = state<number>(history.state?.reportDeal ?? 0),
    [when, dateSet] = state<string>(history.state?.reportDate ?? "");
  useEffect(() => {
    history.replaceState(
      { ...history.state, reportDeal: deal, reportDate: when },
      "",
    );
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
