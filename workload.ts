import { day, validParts, type Data, type Task, type Label } from "./domain.ts";
import { frozen } from "./reviews.ts";
import { plus } from "./schedule.ts";
export type Place = { owner: number; date: string; parts?: Task["parts"] };
export type Shift = {
  kind: "portion";
  key: string;
  from: string;
  date: string;
  hours: number;
};
type CapacityDay = Pick<Place, "date" | "owner"> & { hours: number };
export type Relief = CapacityDay & {
  kind: "relief";
  skip: string[];
  moves: Shift[];
};
export type Change =
  | Relief
  | Shift
  | ({ kind: "capacity"; hours: number } & Place)
  | { kind: "estimate"; key: string; hours: number }
  | ({ kind: "move"; key: string } & Place);
export const when = (a: Task) => a.workDay ?? a.due;
export const startsOn = (a: Task) => a.parts?.[0].date ?? when(a);
export const workDates = (a: Task) => a.parts?.map((x) => x.date) ?? [when(a)];
export const portionHours = (a: Task, date: string) =>
  a.parts
    ? a.parts.find((x) => x.date === date)?.hours
    : when(a) === date
      ? a.hours
      : undefined;
export const plannedHours = (a: Task, week: string[]) =>
  a.parts
    ? a.parts.reduce((n, x) => n + (week.includes(x.date) ? x.hours : 0), 0)
    : week.includes(when(a))
      ? a.hours
      : undefined;
export const stamp = (s: Data) =>
  JSON.stringify([
    s.planRevision,
    s.availability,
    s.studio,
    s.deals
      .filter((d) => d.stage === 3)
      .map((d) => [d.id, d.archived, d.tasks, d.done, d.delivery, d.reviews]),
  ]);
export function jobs(s: Data) {
  const groups = [
    {
      id: 0,
      name: ["عمل داخلي", "Studio work"] as Label,
      tasks: s.studio ?? [],
    },
    ...s.deals.filter((d) => d.stage === 3 && !d.archived),
  ];
  return groups.flatMap((g) =>
    g.tasks.map((task, index) => ({
      key: g.id + "-" + index,
      task,
      index,
      list: g.tasks,
      project: g.name,
      closed:
        task.status === 2 ||
        ("stage" in g && frozen(g as Data["deals"][number], task)),
    })),
  );
}
export type Job = ReturnType<typeof jobs>[number];
export function cell(s: Data, p: Place, all = jobs(s)) {
  const items = all.filter(
    (a) => a.task.owner === p.owner && workDates(a.task).includes(p.date),
  );
  const active = items.filter((a) => !a.closed);
  const capacity =
    s.availability?.[p.owner + "@" + p.date] ??
    (new Date(p.date).getUTCDay() >= 5 ? 0 : [6, 7, 6][p.owner]);
  const used = active.reduce(
    (v, a) => v + (portionHours(a.task, p.date) ?? 0),
    0,
  );
  return {
    ...p,
    items,
    capacity,
    used,
    unknown: active.filter((a) => !a.task.hours).length,
    free: capacity - used,
  };
}
export function obstacle(s: Data, j: Job, p: Place, all = jobs(s)) {
  const a = j.task;
  if (j.closed || a.fixed || a.parts) return "locked";
  if (!a.hours) return "estimate";
  if (!valid(p) || p.date > a.due) return "deadline";
  if (p.date === when(a) && p.owner === a.owner) return "same";
  if (
    (a.dep >= 0 && when(j.list[a.dep]) > p.date) ||
    j.list.some((b) => b.dep === j.index && startsOn(b) < p.date)
  )
    return "dependency";
  const dest = cell(s, p, all);
  if (!dest.capacity) return "off";
  if (dest.unknown) return "unknown";
  if (dest.free < a.hours) return "full";
}
function valid(p: Place) {
  return (
    [0, 1, 2].includes(p.owner) &&
    /^\d{4}-\d{2}-\d{2}$/.test(p.date) &&
    Number.isFinite(Date.parse(p.date)) &&
    day(0, Date.parse(p.date)) === p.date
  );
}
export function suggest(s: Data, j: Job) {
  const a = j.task,
    all = jobs(s);
  for (let n = 0; n <= 7; n++) {
    const date = plus(when(a), n);
    if (date < day()) continue;
    for (const owner of new Set([a.owner, 0, 1, 2])) {
      if (!obstacle(s, j, { owner, date }, all)) return { owner, date };
    }
  }
}
export function shiftBounds(j: Job) {
  const a = j.task;
  const prior = a.dep < 0 ? undefined : j.list[a.dep];
  const start = prior && when(prior) > day() ? when(prior) : day();
  const end = j.list
    .filter((b) => b.dep === j.index)
    .reduce((v, b) => (startsOn(b) < v ? startsOn(b) : v), a.due);
  return { start, end };
}
export function previewShift(s: Data, j: Job, c: Shift, all = jobs(s)) {
  const a = j.task,
    { start, end } = shiftBounds(j);
  const source = portionHours(a, c.from);
  const target = { date: c.date, owner: a.owner };
  if (!a.parts || !source || j.closed || a.fixed || c.key !== j.key)
    return { error: "locked" } as const;
  if (
    typeof c.hours !== "number" ||
    !Number.isInteger(c.hours * 4) ||
    c.hours <= 0 ||
    c.hours > source
  )
    return { error: "amount" } as const;
  if (!valid(target) || c.date > a.due || c.date < day())
    return { error: "deadline" } as const;
  if (c.from === c.date) return { error: "same" } as const;
  if (c.date < start || c.date > end) return { error: "dependency" } as const;
  const dest = cell(s, target, all);
  if (!dest.capacity) return { error: "off" } as const;
  if (dest.unknown) return { error: "unknown" } as const;
  if (dest.free < c.hours) return { error: "full" } as const;
  const map = new Map(a.parts.map((x) => [x.date, x.hours]));
  if (source === c.hours) map.delete(c.from);
  else map.set(c.from, source - c.hours);
  map.set(c.date, (map.get(c.date) ?? 0) + c.hours);
  const parts = Array.from(map, ([date, hours]) => ({ date, hours })).sort(
    (x, y) => x.date.localeCompare(y.date),
  );
  const workDay = parts.at(-1)!.date;
  if (!validParts(parts, workDay, a.hours!, true) || workDay > a.due)
    return { error: "amount" } as const;
  if ((a.dep >= 0 && parts[0].date < when(j.list[a.dep])) || workDay > end)
    return { error: "dependency" } as const;
  return { parts, workDay } as const;
}
export function suggestShift(s: Data, j: Job, from: string, hours: number) {
  const { start, end } = shiftBounds(j),
    all = jobs(s);
  for (let n = 0; n < 31; n++) {
    const date = plus(end, -n);
    if (date < start) break;
    if (
      !previewShift(
        s,
        j,
        { kind: "portion", key: j.key, date, from, hours },
        all,
      ).error
    )
      return date;
  }
}
function checkCapacity(c: CapacityDay) {
  if (
    !valid(c) ||
    typeof c.hours !== "number" ||
    !Number.isInteger(c.hours * 4) ||
    c.hours < 0 ||
    c.hours > 24
  )
    throw Error("capacity");
}
// Simulate in dependency windows, reserving each destination before the next row.
export function reviewDay(s: Data, change: CapacityDay, skip: string[] = []) {
  checkCapacity(change);
  const { owner, date: from, hours } = change;
  const copy = structuredClone(s);
  const all = jobs(copy);
  const before = cell(copy, { owner, date: from }, all);
  (copy.availability ??= {})[owner + "@" + from] = hours;
  let gap = Math.max(0, before.used - hours);
  const moves: Shift[] = [];
  const windowSize = (j: Job) => {
    const { start, end } = shiftBounds(j);
    return Date.parse(end) - Date.parse(start);
  };
  const rows = before.items
    .filter((j) => !j.closed)
    .sort((a, b) => windowSize(a) - windowSize(b))
    .map((j) => {
      const amount = portionHours(j.task, from);
      const { start, end } = shiftBounds(j);
      const blocked = !amount
        ? "unknown"
        : j.task.fixed
          ? "pinned"
          : !j.task.parts
            ? "single"
            : null;
      let reason: string = blocked ?? (skip.includes(j.key) ? "skipped" : "");
      const trips: {
        date: string;
        hours: number;
        used: number;
        capacity: number;
      }[] = [];
      let moved = 0;
      if (!reason && gap > 0 && amount) {
        let eligible = false,
          unrated = false;
        for (let n = 0; n < 31 && gap > 0 && moved < amount; n++) {
          const date = plus(end, -n);
          if (date < start) break;
          if (date === from) continue;
          eligible = true;
          const to = cell(copy, { owner, date }, all);
          if (to.unknown) {
            unrated = true;
            continue;
          }
          const size = Math.min(amount - moved, gap, to.free);
          if (size <= 0) continue;
          const command: Shift = {
            kind: "portion",
            key: j.key,
            from,
            date,
            hours: size,
          };
          const result = previewShift(copy, j, command, all);
          if (!result.parts) continue;
          j.task.parts = result.parts;
          j.task.workDay = result.workDay;
          gap -= size;
          moved += size;
          moves.push(command);
          trips.push({
            date,
            hours: size,
            used: to.used,
            capacity: to.capacity,
          });
        }
        if (gap > 0 && moved < amount)
          reason = !eligible ? "window" : unrated ? "unrated" : "space";
      }
      return {
        key: j.key,
        title: j.task.title,
        project: j.project,
        amount,
        blocked,
        reason,
        trips,
        moved,
      };
    });
  const after = cell(copy, { owner, date: from }, all);
  return {
    rows,
    moves,
    capacity: before.capacity,
    before: before.used,
    after: after.used,
    unknown: after.unknown,
    gap,
    ok: !gap && !after.unknown,
  };
}
export type Restore = {
  source?: string;
  stamp: string;
  apply: (data: Data) => void;
};
export function commit(
  s: Data,
  actor: number,
  expected: string,
  c: Change,
): Restore {
  if (actor !== 0 || stamp(s) !== expected) throw Error("stale");
  let apply: Restore["apply"];
  if (c.kind === "relief") {
    const review = reviewDay(s, c, c.skip);
    if (
      !review.moves.length ||
      JSON.stringify(review.moves) !== JSON.stringify(c.moves)
    )
      throw Error("stale");
    // Replay into a private workspace. Publish only after every move succeeds.
    const copy = structuredClone(s);
    const restores: Restore[] = [];
    for (const command of [
      {
        kind: "capacity" as const,
        owner: c.owner,
        date: c.date,
        hours: c.hours,
      },
      ...review.moves,
    ]) {
      restores.push(commit(copy, actor, stamp(copy), command));
    }
    const original = jobs(s);
    const changed = jobs(copy);
    for (const move of review.moves) {
      const task = original.find((j) => j.key === move.key)!.task;
      const next = changed.find((j) => j.key === move.key)!.task;
      task.parts = next.parts;
      task.workDay = next.workDay;
    }
    s.availability = copy.availability;
    apply = (data) => {
      for (const r of restores.slice().reverse()) r.apply(data);
    };
  } else if (c.kind === "capacity") {
    checkCapacity(c);
    const key = c.owner + "@" + c.date,
      old = s.availability?.[key];
    (s.availability ??= {})[key] = c.hours;
    apply = (data) => {
      if (old === undefined) delete data.availability![key];
      else data.availability![key] = old;
    };
  } else {
    const j = jobs(s).find((a) => a.key === c.key);
    if (
      !j ||
      j.closed ||
      j.task.fixed ||
      (j.task.parts && c.kind !== "portion")
    )
      throw Error();
    const old = { ...j.task };
    if (c.kind === "portion") {
      const plan = previewShift(s, j, c);
      if (!plan.parts) throw Error(plan.error);
      j.task.parts = plan.parts;
      j.task.workDay = plan.workDay;
    } else if (c.kind === "estimate") {
      if (!Number.isInteger(c.hours * 4) || c.hours <= 0 || c.hours > 24)
        throw Error();
      j.task.hours = c.hours;
    } else {
      if (obstacle(s, j, c)) throw Error();
      j.task.owner = c.owner;
      j.task.workDay = c.date;
    }
    apply = (data) => {
      const row = jobs(data).find((a) => a.key === c.key)!;
      row.list[row.index] = old;
    };
  }
  s.planRevision = (s.planRevision ?? 0) + 1;
  return {
    stamp: stamp(s),
    apply,
    source: c.kind === "portion" ? c.from : undefined,
  };
}
export function revert(s: Data, actor: number, r: Restore) {
  if (actor !== 0 || stamp(s) !== r.stamp) throw Error("stale");
  r.apply(s);
  s.planRevision = (s.planRevision ?? 0) + 1;
}
