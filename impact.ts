import {
  day,
  people,
  validParts,
  type Portion,
  type Data,
  type Deal,
} from "./domain.ts";
import { jobs, when, cell, portionHours, type Place } from "./workload.ts";
import { plus } from "./schedule.ts";
import type { Offer } from "./scope.ts";

export type Allocation = { slots: Place[]; signature: string };
export const initialSlots = (o: Offer): Place[] =>
  o.steps.map(() => ({ date: o.due, owner: o.owner }));
const real = (date: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(date) &&
  Number.isFinite(Date.parse(date)) &&
  day(0, Date.parse(date)) === date;
export function ordered(o: Offer, slots: Place[]) {
  return (
    slots.length === o.steps.length &&
    slots.every(
      (p, i) =>
        Number.isInteger(p.owner) &&
        !!people[p.owner] &&
        real(p.date) &&
        p.date <= o.due &&
        (!p.parts || validParts(p.parts, p.date, o.steps[i].hours)) &&
        (!i || (p.parts?.[0].date ?? p.date) >= slots[i - 1].date),
    )
  );
}
function earliest(d: Deal, o: Offer) {
  const prev = d.tasks[o.dep];
  return prev && prev.status !== 2 && when(prev) > day() ? when(prev) : day();
}
export function impact(s: Data, d: Deal, o: Offer, slots: Place[]) {
  const all = jobs(s),
    start = earliest(d, o);
  const dates = [
    ...new Set(
      slots
        .flatMap((p) => p.parts?.map((x) => x.date) ?? [p.date])
        .filter(real),
    ),
  ].sort();
  const rows = people.map((_, owner) => {
    const days = dates.map((date) => {
      const c = cell(s, { owner, date }, all);
      const extra = slots.reduce(
        (n, p, i) =>
          n +
          (p.owner === owner
            ? assignedHours(p, date, o.steps[i]?.hours || 0)
            : 0),
        0,
      );
      return { ...c, extra, after: c.used + extra };
    });
    const sum = (f: (x: (typeof days)[number]) => number) =>
      days.reduce((n, x) => n + f(x), 0);
    return {
      owner,
      days,
      before: sum((x) => x.used),
      after: sum((x) => x.after),
      capacity: sum((x) => x.capacity),
      unknown: sum((x) => x.unknown),
    };
  });
  const affected = rows.flatMap((r) => r.days).filter((x) => x.extra > 0);
  const conflicts = affected.filter((x) => x.after > x.capacity || x.unknown);
  const invalid =
    !ordered(o, slots) ||
    slots.some((x) => (x.parts?.[0].date ?? x.date) < start) ||
    o.steps.some(
      (a) => a.hours <= 0 || a.hours > 24 || !Number.isInteger(a.hours * 4),
    );
  const problems = slots.flatMap((x, i) => {
    if (!x.parts) return [];
    const dates = x.parts.map((p) => p.date);
    const delta = o.steps[i].hours - x.parts.reduce((a, p) => a + p.hours, 0);
    const reason = dates.some((v) => !real(v))
      ? "date"
      : new Set(dates).size !== dates.length
        ? "duplicate"
        : dates.some((v, n) => n > 0 && v < dates[n - 1])
          ? "order"
          : x.parts.some((p) => p.hours <= 0 || !Number.isInteger(p.hours * 4))
            ? "quarter"
            : delta
              ? "total"
              : null;
    return reason ? [{ i, reason, delta }] : [];
  });
  const signature = JSON.stringify([
    o.dep,
    d.tasks[o.dep]?.status,
    d.tasks[o.dep] ? when(d.tasks[o.dep]) : null,
    slots,
    affected.map((c) => [
      c.capacity,
      c.items
        .filter((x) => !x.closed)
        .map((x) => [x.key, portionHours(x.task, c.date)]),
    ]),
  ]);
  return {
    rows,
    dates,
    conflicts,
    problems,
    invalid,
    signature,
    start,
    ok: !invalid && !conflicts.length,
  };
}
export function matches(s: Data, d: Deal, o: Offer) {
  if (!o.plan) return true;
  const x = impact(s, d, o, o.plan.slots);
  return x.ok && x.signature === o.plan.signature;
}
// Greedy in dependency order. Prefer the selected owner on the promised date,
// then earlier working days. Extend the deadline only if the current window fails.
export function alternative(s: Data, d: Deal, o: Offer) {
  if (
    !real(o.due) ||
    o.steps.some(
      (t) => t.hours <= 0 || t.hours > 24 || !Number.isInteger(t.hours * 4),
    )
  )
    return;
  const all = jobs(s),
    start = earliest(d, o);
  function attempt(n: number) {
    const slots: Place[] = [];
    for (const [index, step] of o.steps.entries()) {
      let found = false;
      for (let offset = n; offset <= 14 && !found; offset++) {
        const date = plus(o.due, offset);
        if (date < start || date < (slots.at(-1)?.date ?? "")) continue;
        for (const owner of new Set([o.owner, ...people.map((_, i) => i)])) {
          const c = cell(s, { owner, date }, all);
          const prior = slots.reduce(
            (x, p, i) =>
              x + (owner === p.owner && date === p.date ? o.steps[i].hours : 0),
            0,
          );
          if (!c.unknown && c.free - prior >= step.hours) {
            slots[index] = { date, owner };
            found = true;
            break;
          }
        }
      }
      if (!found) return;
    }
    return {
      slots,
      due: slots.at(-1)!.date > o.due ? slots.at(-1)!.date : o.due,
    };
  }
  let best = attempt(0);
  for (
    let n = -1;
    n >= -7 && (!best || best.due > o.due) && plus(o.due, n) >= start;
    n--
  ) {
    const next = attempt(n);
    if (next && (!best || next.due < best.due)) best = next;
  }
  return best;
}

export function assignedHours(slot: Place, date: string, hours: number) {
  return (
    slot.parts?.reduce((sum, p) => sum + (p.date === date ? p.hours : 0), 0) ??
    (date === slot.date ? hours : 0)
  );
}
export function splitWindow(d: Deal, o: Offer, slots: Place[], i: number) {
  const start = i ? slots[i - 1].date : earliest(d, o);
  const end = slots[i + 1]?.parts?.[0].date ?? slots[i + 1]?.date ?? o.due;
  return { start, end };
}
export function distribute(
  s: Data,
  d: Deal,
  o: Offer,
  slots: Place[],
  i: number,
) {
  const { start, end } = splitWindow(d, o, slots, i),
    all = jobs(s),
    owner = slots[i].owner;
  const parts: Portion[] = [];
  let remaining = o.steps[i].hours;
  if (
    !real(start) ||
    !real(end) ||
    !Number.isInteger(remaining * 4) ||
    remaining <= 0
  )
    return;
  for (
    let n = 0;
    n < 31 && (remaining > 0 || (parts.length === 1 && parts[0].hours >= 0.5));
    n++
  ) {
    const date = plus(end, -n);
    if (date < start) break;
    const c = cell(s, { owner, date }, all);
    if (c.unknown) continue;
    const other = slots.reduce(
      (sum, p, k) =>
        sum +
        (k !== i && p.owner === owner
          ? assignedHours(p, date, o.steps[k].hours)
          : 0),
      0,
    );
    if (!remaining && c.free - other >= 0.25) {
      const earlier = Math.min(
        Math.floor(parts[0].hours * 2) / 4,
        c.free - other,
      );
      parts[0].hours -= earlier;
      parts.unshift({ date, hours: earlier });
      break;
    }
    const hours = Math.min(remaining, c.free - other);
    if (hours <= 0) continue;
    parts.unshift({ date, hours });
    remaining -= hours;
  }
  if (!parts.length) return;
  return {
    owner,
    date: parts.at(-1)!.date,
    ...(parts.length > 1 ? { parts } : {}),
    remaining,
  };
}
