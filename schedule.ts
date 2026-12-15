import {
  day,
  log,
  updateTask,
  type Data,
  type Deal,
  type Label,
} from "./domain.ts";
export type Slot = {
  key: string;
  id: number;
  index: number;
  owner: number;
  title: Label;
  date: string;
  project: Label;
  complete: boolean;
};
export function slots(data: Data) {
  const rows: Slot[] = [];
  for (const d of data.deals) {
    if (d.archived || d.stage === 4) continue;
    const common = { id: d.id, project: d.name };
    if (d.stage < 3)
      rows.push({
        ...common,
        key: d.id + "-deal",
        index: -1,
        owner: d.owner,
        title: d.name,
        date: d.date,
        complete: false,
      });
    else
      d.tasks.forEach((a, index) =>
        rows.push({
          ...common,
          key: d.id + "-" + index,
          index,
          owner: a.owner,
          title: a.title,
          date: a.due,
          complete: a.status === 2,
        }),
      );
  }
  return rows.sort(
    (a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key),
  );
}
export function conflict(d: Deal, index: number, date: string) {
  if (index < 0) return;
  const dep = d.tasks[index]?.dep;
  if (dep !== -1 && d.tasks[dep]?.due > date) return d.tasks[dep];
  return d.tasks.find((a) => a.dep === index && a.due < date);
}
export function reschedule(data: Data, ref: Slot, date: string, actor: number) {
  const found = slots(data).find((x) => x.key === ref.key);
  if (
    !found ||
    found.date !== ref.date ||
    found.complete ||
    found.owner !== ref.owner ||
    (actor && (found.index < 0 || found.owner !== actor)) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    day(0, Date.parse(date)) !== date ||
    date === ref.date
  )
    throw Error("stale");
  const d = data.deals.find((a) => a.id === ref.id)!;
  if (found.index < 0) d.date = date;
  else {
    const a = d.tasks[found.index];
    if (d.delivery || a.fixed) throw Error("locked");
    updateTask(d.tasks, found.index, { ...a, due: date });
  }
  log(data, d.id, [
    "تغيّر الموعد من " + found.date + " إلى " + date,
    "Rescheduled from " + found.date + " to " + date,
  ]);
  return { ...found, date };
}
export const plus = (v: string, n: number) => day(n, Date.parse(v));
export function month(v: string, n: number) {
  const a = new Date(v);
  a.setUTCDate(1);
  a.setUTCMonth(a.getUTCMonth() + n);
  return a.toISOString().slice(0, 10);
}
export function period(v: string, weekly: boolean) {
  const start = weekly ? v : month(v, 0);
  const first = plus(start, -new Date(start).getUTCDay());
  const count = weekly
    ? 7
    : Math.ceil((Date.parse(month(v, 1)) - Date.parse(first)) / 604800000) * 7;
  return Array.from({ length: count }, (_, i) => plus(first, i));
}
function fold(s: string) {
  let row = "",
    n = 0;
  for (const char of s) {
    const size = new TextEncoder().encode(char).length;
    if (n + size > 75) {
      row += "\r\n ";
      n = 1;
    }
    row += char;
    n += size;
  }
  return row;
}
export function calendarFile(rows: Slot[], label: (a: Label) => string) {
  const stamp =
    new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const clean = (v: string) =>
    v
      .replace(/\\/g, "\\\\")
      .replace(/\r\n|\n|\r/g, "\\n")
      .replace(/[,;]/g, (x) => "\\" + x);
  const key = (v: string) => v.replaceAll("-", "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//FlowDesk//Demo//EN",
    "CALSCALE:GREGORIAN",
    ...rows.flatMap((a) => [
      "BEGIN:VEVENT",
      "UID:" + a.key + "@flowdesk.invalid",
      "DTSTAMP:" + stamp,
      "DTSTART;VALUE=DATE:" + key(a.date),
      "DTEND;VALUE=DATE:" + key(plus(a.date, 1)),
      "SUMMARY:" + clean(label(a.title)),
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}

