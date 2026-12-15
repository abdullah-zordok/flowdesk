import { balance, day, latest, type Deal } from "./domain.ts";

export const bands = [
  "old",
  "mid",
  "recent",
  "today",
  "future",
  "unset",
] as const;
export type Band = (typeof bands)[number];
export type AgingFilter = Band | "all" | "late";
export const isCurrentContract = (d: Deal) =>
  d.stage === 3 && !d.archived && latest(d)?.state === "accepted";
export function agingBand(days: number | null): Band {
  return days === null
    ? "unset"
    : days < 0
      ? "future"
      : days === 0
        ? "today"
        : days <= 7
          ? "recent"
          : days <= 30
            ? "mid"
            : "old";
}
export const parseBand = (key: string | null): AgingFilter =>
  bands.find((x) => x === key) ?? (key === "all" ? "all" : "late");
export function aging(
  deals: Deal[],
  filter: AgingFilter = "late",
  today = day(),
) {
  const rows = deals.filter(isCurrentContract).flatMap((d) => {
    const { remaining, due } = balance(d);
    if (!remaining) return [];
    const days = due
      ? Math.round((Date.parse(today) - Date.parse(due)) / 86400000)
      : null;
    return [
      {
        id: d.id,
        client: d.client,
        name: d.name,
        due,
        days,
        amount: remaining,
        band: agingBand(days),
      },
    ];
  });
  const summarize = (items: typeof rows) => ({
    count: items.length,
    amount: items.reduce((n, x) => n + x.amount, 0),
    clients: new Set(items.map((x) => x.client)).size,
  });
  const late = rows.filter((x) => x.days !== null && x.days > 0);
  const match =
    filter === "all"
      ? rows
      : filter === "late"
        ? late
        : rows.filter((x) => x.band === filter);
  const groups = new Map<number, typeof rows>();
  for (const row of match) {
    if (!groups.has(row.client)) groups.set(row.client, []);
    groups.get(row.client)!.push(row);
  }
  const customers = Array.from(groups, ([client, items]) => {
    items.sort(
      (a, b) => (b.days ?? -Infinity) - (a.days ?? -Infinity) || a.id - b.id,
    );
    return { client, ...summarize(items), items, oldest: items[0].days };
  }).sort((a, b) => b.amount - a.amount || a.client - b.client);
  return {
    today,
    filter,
    all: summarize(rows),
    late: summarize(late),
    selection: summarize(match),
    customers,
    segments: bands.map((key) => ({
      key,
      ...summarize(rows.filter((r) => r.band === key)),
    })),
  };
}
