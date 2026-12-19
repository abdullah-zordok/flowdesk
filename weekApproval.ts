import { day, people, type Data } from "./domain.ts";
import { timeReview } from "./time.ts";

export function reviewDate(value: string | null) {
  return value &&
    value >= "2000-01-02" &&
    /^20\d{2}-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    day(0, Date.parse(value)) === value
    ? value
    : day();
}

// The existing ledger owns day/owner allocation, including split work and
// historical entries. Do not copy task descriptions or notes into approvals.
export function weekSummaries(data: Data, cursor: string, role: number) {
  const report = timeReview(data, cursor, role);
  const { week } = report;
  return people.flatMap((_, member) => {
    if (role && member !== role) return [];
    const rows = report.rows.filter((row) => row.owner === member);
    const datesByTask = new Map<string, string[]>();
    const days = report.days.map((d) => {
      const lines = d.rows.filter((row) => row.owner === member);
      for (const { j } of lines) {
        const list = datesByTask.get(j.key) ?? [];
        list.push(d.date);
        datesByTask.set(j.key, list);
      }
      return {
        date: d.date,
        lines,
        planned: lines.reduce((s, r) => s + (r.estimate ?? 0), 0),
        logged: lines.reduce((s, r) => s + r.actual, 0),
      };
    });
    const signature = JSON.stringify([
      week[0],
      member,
      days.map((d) =>
        d.lines
          .map((row) => [
            row.j.key,
            row.planned,
            row.estimate ?? null,
            row.work.map((e) => [e.id, e.ms, e.source]).sort(),
          ])
          .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
      ),
    ]);
    const timer = data.time?.timers.find(
      (r) => r.owner === member && week.includes(r.date),
    );
    return [
      {
        member,
        week,
        rows,
        days,
        timer,
        signature,
        datesByTask,
        storageKey: "flowdesk.week.v1." + week[0] + "." + member,
        logged: days.reduce((n, d) => n + d.logged, 0),
        planned: days.reduce((n, d) => n + d.planned, 0),
        unknown: rows.filter((r) => r.planned && r.estimate === undefined)
          .length,
      },
    ];
  });
}
export type Summary = ReturnType<typeof weekSummaries>[number];
export type Approval = {
  id: string;
  signature: string;
  approvedAt: number;
  reopenedAt?: number;
  logged: number;
  planned: number;
};
export function readApproval(value: string | null): Approval | null {
  if (value === null) return null;
  const a = JSON.parse(value);
  if (
    !a ||
    typeof a.id !== "string" ||
    typeof a.signature !== "string" ||
    ![a.logged, a.planned, a.approvedAt, a.reopenedAt ?? 0].every(
      (n) => Number.isSafeInteger(n) && n >= 0 && n <= 8640000000000000,
    )
  )
    throw Error("storage");
  return a;
}
export function status(row: Summary, a: Approval | null) {
  if (!a)
    return row.rows.length || row.timer
      ? ("open" as const)
      : ("empty" as const);
  if (a.reopenedAt !== undefined) return "reopened" as const;
  return a.signature === row.signature
    ? ("approved" as const)
    : ("changed" as const);
}
export function decideWeek(
  data: Data,
  actor: number,
  shown: Summary,
  expected: Approval | null,
  current: Approval | null,
  action: "approve" | "reopen",
  now = Date.now(),
): Approval {
  if (actor !== 0 || expected?.id !== current?.id) throw Error("conflict");
  const row = weekSummaries(data, shown.week[0], actor).find(
    (x) => x.member === shown.member,
  );
  if (!row || row.signature !== shown.signature) throw Error("conflict");
  const phase = status(row, current);
  if (action === "reopen") {
    if (!current || (phase !== "approved" && phase !== "changed"))
      throw Error("conflict");
    return { ...current, id: crypto.randomUUID(), reopenedAt: now };
  }
  if (!row.logged || phase === "approved") throw Error("conflict");
  return {
    id: crypto.randomUUID(),
    signature: row.signature,
    approvedAt: now,
    logged: row.logged,
    planned: row.planned,
  };
}
