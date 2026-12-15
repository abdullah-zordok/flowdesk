import {
  subtotal,
  total,
  type Deal,
  type Quote,
  type Label,
  type Line,
} from "./domain.ts";

// Explicit public projection for the document and both sides of a comparison.
function publicLine({ title, qty, price, scope }: Line): Line {
  return {
    title,
    qty,
    price,
    ...(scope
      ? { scope: { output: scope.output, days: scope.days, steps: [] } }
      : {}),
  };
}
export function publicQuote(q: Quote): Quote {
  const { v, bundle, off, until, note, terms, state, reply } = q;
  return {
    v,
    bundle,
    off,
    until,
    note,
    terms,
    state,
    reply,
    lines: q.lines.map(publicLine),
  };
}
const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
const label = (a: Label) => JSON.stringify(typeof a === "string" ? [a, a] : a);
const fingerprint = (a: Line) =>
  JSON.stringify([
    label(a.title),
    a.qty,
    a.price,
    a.scope && label(a.scope.output),
    a.scope?.days,
  ]);
type Pair = { before?: Line; after?: Line; delta: number };
function matchLines(before: Line[], after: Line[]) {
  const old = new Set(before),
    fresh = new Set(after),
    changes: Pair[] = [];
  const record = (a?: Line, b?: Line) => {
    if (a) old.delete(a);
    if (b) fresh.delete(b);
    if (a && b && fingerprint(a) === fingerprint(b)) return;
    changes.push({
      before: a && publicLine(a),
      after: b && publicLine(b),
      delta: (b ? subtotal(b) : 0) - (a ? subtotal(a) : 0),
    });
  };
  // Consume each occurrence independently. Never zip unmatched rows by position.
  for (const b of fresh) {
    if (!b.lineId) continue;
    const matches = before.filter((a) => a.lineId === b.lineId);
    if (
      matches.length === 1 &&
      after.filter((a) => a.lineId === b.lineId).length === 1
    )
      record(matches[0], b);
  }
  for (const b of fresh) {
    const a = [...old].find((x) => fingerprint(x) === fingerprint(b));
    if (a) record(a, b);
  }
  // Ambiguous duplicates or legacy renames are removals and additions.
  for (const b of fresh) {
    const equal = (a: Line) => label(a.title) === label(b.title);
    const matches = [...old].filter(equal);
    if (matches.length === 1 && [...fresh].filter(equal).length === 1)
      record(matches[0], b);
  }
  for (const a of old) record(a);
  for (const b of fresh) record(undefined, b);
  return changes;
}
export function quoteComparison(d: Deal, version: number, guest = false) {
  const pos = d.quotes.findIndex((q) => q.v === version);
  if (pos < 1) return;
  const current = d.quotes[pos];
  const previous = d.quotes
    .slice(0, pos)
    .reverse()
    .find((q) => q.state !== "draft");
  if (!previous) return;
  if (
    guest &&
    (d.stage !== 2 ||
      pos !== d.quotes.length - 1 ||
      current.state !== "sent" ||
      previous.state !== "changes")
  )
    return;
  const summary = (q: Quote) => ({
    v: q.v,
    off: q.off,
    until: q.until,
    note: q.note,
    terms: q.terms,
    bundle: q.bundle,
    gross: q.lines.reduce((n, x) => n + subtotal(x), 0),
    amount: total(q),
    outputs: q.lines.flatMap((x) =>
      x.scope ? [{ output: x.scope.output, days: x.scope.days }] : [],
    ),
  });
  const before = summary(previous),
    after = summary(current);
  const lines = matchLines(
    previous.lines.map((x) => ({ ...x })),
    current.lines.map((x) => ({ ...x })),
  );
  const net = after.amount - before.amount,
    items = after.gross - before.gross;
  // Hundredths of a halala, after rounding individual lines via subtotal.
  const discount100 = before.gross * before.off - after.gross * after.off;
  const rounding100 = (net - items) * 100 - discount100;
  const fields = (
    ["bundle", "outputs", "off", "until", "terms", "note"] as const
  ).filter((key) => !same(before[key], after[key]));
  return { before, after, lines, fields, net, items, discount100, rounding100 };
}
export type QuoteComparison = NonNullable<ReturnType<typeof quoteComparison>>;
