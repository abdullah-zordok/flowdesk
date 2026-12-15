import { type Data, day } from "./domain.ts";
import { period } from "./schedule.ts";
import { jobs, workDates, portionHours, type Job } from "./workload.ts";
export type Entry = {
  id: string;
  key: string;
  owner: number;
  date: string;
  ms: number;
  note: string;
  source: "timer" | "manual";
};
export type Running = Pick<Entry, "id" | "key" | "owner" | "ms" | "date"> & {
  started: number | null;
};
export type Ledger = { revision: number; entries: Entry[]; timers: Running[] };
export type Action =
  | { kind: "start" | "pause" | "resume" | "finish" | "discard" }
  | { kind: "manual"; id?: string; date: string; ms: number; note: string };
const check = (ok: unknown) => {
  if (!ok) throw Error("time");
};
export const tick = (r: Running, now = Date.now()) =>
  r.ms + (r.started === null ? 0 : Math.max(0, now - r.started));
export const available = (j: Job) =>
  !j.closed && (j.task.dep < 0 || j.list[j.task.dep].status === 2);
export const snapshot = (s: Data, key: string) =>
  JSON.stringify([s.time?.revision, jobs(s).find((j) => j.key === key)?.task]);
export function validateTime(s: Data) {
  const ledger = s.time;
  if (!ledger) return;
  const all = jobs(s),
    ids = new Set(),
    owners = new Set();
  check(
    Number.isSafeInteger(ledger.revision) &&
      ledger.revision >= 0 &&
      Array.isArray(ledger.entries) &&
      Array.isArray(ledger.timers),
  );
  for (const x of [...ledger.entries, ...ledger.timers]) {
    check(
      typeof x.id === "string" &&
        x.id &&
        !ids.has(x.id) &&
        typeof x.key === "string" &&
        [0, 1, 2].includes(x.owner) &&
        Number.isSafeInteger(x.ms) &&
        x.ms >= 0 &&
        day(0, Date.parse(x.date)) === x.date,
    );
    ids.add(x.id);
  }
  for (const x of ledger.entries)
    check(
      x.ms >= 1000 &&
        typeof x.note === "string" &&
        x.note.length <= 200 &&
        ["timer", "manual"].includes(x.source),
    );
  for (const x of ledger.timers) {
    const j = all.find((j) => j.key === x.key);
    check(
      j &&
        available(j) &&
        j.task.owner === x.owner &&
        !owners.has(x.owner) &&
        (x.started === null || Number.isSafeInteger(x.started)),
    );
    owners.add(x.owner);
  }
}
export function track(
  s: Data,
  key: string,
  actor: number,
  expected: string,
  a: Action,
  now = Date.now(),
) {
  const j = jobs(s).find((j) => j.key === key);
  if (
    !j ||
    snapshot(s, key) !== expected ||
    !available(j) ||
    (actor !== 0 && actor !== j.task.owner)
  )
    throw Error("stale");
  const owner = j.task.owner,
    ledger: Ledger = structuredClone(
      s.time ?? { revision: 0, timers: [], entries: [] },
    );
  const r = ledger.timers.find((r) => r.owner === owner);
  if (a.kind === "manual") {
    const old = a.id ? ledger.entries.find((x) => x.id === a.id) : undefined;
    check(!a.id || (old && old.key === key && (!actor || old.owner === actor)));
    const note = a.note.trim();
    check(
      a.date <= day(0, now) &&
        day(0, Date.parse(a.date)) === a.date &&
        note.length <= 200 &&
        Number.isInteger(a.ms / 1000) &&
        a.ms >= 1000 &&
        a.ms <= 86400000,
    );
    const member = old?.owner ?? owner;
    check(
      !ledger.entries.some(
        (e) =>
          e !== old &&
          e.key === key &&
          e.owner === member &&
          e.date === a.date &&
          e.ms === a.ms &&
          e.note === note,
      ),
    );
    const entry: Entry = {
      id: old?.id ?? crypto.randomUUID(),
      owner: member,
      key,
      date: a.date,
      ms: a.ms,
      note,
      source: old?.source ?? "manual",
    };
    if (old) Object.assign(old, entry);
    else ledger.entries.push(entry);
  } else if (a.kind === "start") {
    check(!r);
    ledger.timers.push({
      id: crypto.randomUUID(),
      owner,
      key,
      date: day(0, now),
      ms: 0,
      started: now,
    });
  } else {
    if (!r || r.key !== key) throw Error();
    if (a.kind === "resume") {
      check(r.started === null);
      r.started = now;
    } else if (a.kind === "pause") {
      check(r.started !== null && now >= r.started);
      r.ms = tick(r, now);
      r.started = null;
    } else {
      if (a.kind === "finish") {
        const ms = Math.floor(tick(r, now) / 1000) * 1000;
        check(ms >= 1000 && (r.started === null || now >= r.started));
        ledger.entries.push({
          id: r.id,
          owner,
          key,
          date: r.date,
          ms,
          note: "",
          source: "timer",
        });
      }
      ledger.timers = ledger.timers.filter((x) => x !== r);
    }
  }
  ledger.revision++;
  validateTime({ ...s, time: ledger });
  s.time = ledger;
}

type ReviewLine = {
  j: Job;
  owner: number;
  work: Entry[];
  planned: boolean;
  actual: number;
  estimate?: number;
};
export const differs = (row: ReviewLine) =>
  !row.planned || row.estimate === undefined || row.actual !== row.estimate;
export function nextDifference(
  days: { date: string; attention: boolean }[],
  cursor: string,
) {
  const start = days.findIndex((x) => x.date === cursor);
  for (let i = 1; i <= days.length; i++) {
    const candidate = days[(start + i) % days.length];
    if (candidate.attention) return candidate.date;
  }
}
export function timeReview(
  s: Data,
  cursor: string,
  actor: number,
  filter = -1,
) {
  const member = actor || filter;
  const visible = (owner: number) => member === -1 || owner === member;
  const active = jobs(s);
  const index = new Map(active.map((j) => [j.key, j]));
  const week = period(cursor, true);
  const daily = week.map((date) => ({
    date,
    lines: new Map<string, ReviewLine>(),
  }));
  // A new owner gets the plan, never another person's time entries.
  function line(bucket: Map<string, ReviewLine>, j: Job, owner: number) {
    const id = j.key + "@" + owner;
    let row = bucket.get(id);
    if (!row) {
      row = { j, owner, actual: 0, planned: false, work: [] };
      bucket.set(id, row);
    }
    return row;
  }
  for (const j of active) {
    if (!visible(j.task.owner)) continue;
    for (const date of workDates(j.task)) {
      const day = daily.find((x) => x.date === date);
      if (!day) continue;
      const row = line(day.lines, j, j.task.owner);
      row.planned = true;
      const amount = portionHours(j.task, date);
      if (amount !== undefined) row.estimate = amount * 3600000;
    }
  }
  for (const e of s.time?.entries ?? []) {
    if (!visible(e.owner)) continue;
    const day = daily.find((x) => x.date === e.date);
    if (!day) continue;
    let j = index.get(e.key);
    if (!j) {
      // Archived projects retain read-only history but contribute no active plan.
      const [id, i] = e.key.split("-").map(Number);
      const d = s.deals.find((d) => d.id === id);
      const task = d?.tasks[i] ?? {
        title: ["مهمة سابقة", "Former task"] as [string, string],
        owner: e.owner,
        due: e.date,
        status: 2,
        dep: -1,
      };
      j = {
        key: e.key,
        task,
        index: i,
        list: d?.tasks ?? [task],
        project: d?.name ?? ["الأرشيف", "Archive"],
        closed: true,
      };
      index.set(e.key, j);
    }
    const row = line(day.lines, j, e.owner);
    row.work.push(e);
    row.actual += e.ms;
  }
  const sum = (bucket: Map<string, ReviewLine>) => {
    const rows = Array.from(bucket.values()).sort(
      (a, b) => b.actual - a.actual,
    );
    return {
      rows,
      total: rows.reduce((n, r) => n + r.actual, 0),
      estimate: rows.reduce((n, r) => n + (r.estimate ?? 0), 0),
      unknown: rows.filter((r) => r.planned && r.estimate === undefined).length,
    };
  };
  const aggregate = new Map<string, ReviewLine>();
  const days = daily.map(({ date, lines }) => {
    const summary = sum(lines);
    for (const r of summary.rows) {
      const combined = line(aggregate, r.j, r.owner);
      combined.actual += r.actual;
      combined.work.push(...r.work);
      combined.planned ||= r.planned;
      if (r.estimate !== undefined)
        combined.estimate = (combined.estimate ?? 0) + r.estimate;
    }
    return { date, attention: summary.rows.some(differs), ...summary };
  });
  return { week, days, member, ...sum(aggregate) };
}
