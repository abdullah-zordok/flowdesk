import { z } from "zod";
import { validate, type Data } from "./domain.ts";

const obj = z.strictObject,
  n = z.int().nonnegative(),
  owner = n.max(2),
  at = n.max(8640000000000000),
  text = z
    .string()
    .max(8192)
    .refine((x) => !x.includes("\0")),
  date = z.iso.date(),
  label = z.union([text, z.tuple([text, text])]),
  key = text.min(1),
  dep = z.int().min(-1),
  hours = z.number().min(0).max(24),
  parts = z.array(obj({ date, hours })).max(96).optional(),
  blank = z.literal("");
const task = obj({
  title: label,
  owner,
  dep,
  due: date,
  status: n.max(2),
  hours: hours.optional(),
  fixed: z.boolean().optional(),
  phase: n.optional(),
  amendment: n.positive().optional(),
  workDay: date.optional(),
  parts,
});
const tasks = z.array(task).max(256);
const line = obj({
  lineId: key.optional(),
  title: label,
  price: n,
  qty: n.positive(),
  scope: obj({
    output: label,
    days: n,
    steps: z.array(label).min(1),
  }).optional(),
});
const quote = obj({
  bundle: label.optional(),
  v: n,
  lines: z.array(line).min(1).max(50),
  off: n.max(100),
  until: date,
  note: text,
  terms: label,
  state: z.enum(["draft", "sent", "changes", "accepted"]),
  reply: text,
});
const payment = obj({
  ref: text,
  amount: n.positive(),
  time: at,
  voided: obj({ reason: z.literal("Reversed"), time: at }).optional(),
});
const review = obj({
  key,
  quote: n,
  phase: n,
  version: n,
  at: at.nullable(),
  content: text,
  changes: text,
  privateNote: blank,
  classification: z.union([z.literal("included"),obj({request:key})]).optional(),
  decision: obj({
    kind: z.enum(["approved", "changes"]),
    at,
    comment: text,
  }).optional(),
});
const offer = obj({
  output: text,
  steps: z
    .array(obj({ title: text, hours }))
    .min(1)
    .max(6),
  price: n,
  due: date,
  dep,
  owner,
  privateNote: blank,
  plan: obj({
    slots: z.array(obj({ owner, date, parts })),
    signature: z.string().max(65536),
  }).optional(),
});
const edition = offer.extend({
  key,
  at,
  before: obj({
    scope: z.array(label),
    tasks: z.array(label),
    hours: z.number().nonnegative(),
    cost: n,
    due: date,
  }),
});
const request = obj({
  key,
  at,
  number: n.optional(),
  quote: n,
  by: z.enum(["client", "team"]),
  description: text,
  versions: z.array(edition),
  decision: obj({ key, at, accepted: z.boolean(), comment: text }).optional(),
  draft: obj({ key, at, offer, rawPrice: text.optional() }).optional(),
});
const amendment = obj({
  request: key,
  key,
  number: n,
  at,
  output: text,
  price: n,
  hours: z.number().nonnegative(),
  due: date,
});
const deal = obj({
  id: n.positive(),
  name: label,
  client: n.max(3),
  owner,
  value: n,
  date,
  stage: n.max(4),
  since: date,
  history: z.array(obj({ stage: n.max(4), start: date, end: date })).optional(),
  reason: text,
  quotes: z.array(quote),
  tasks,
  messages: z.array(text).max(0),
  delivery: text,
  response: text,
  done: z.boolean(),
  archived: z.boolean(),
  requests: z.array(request).optional(),
  amendments: z.array(amendment).optional(),
  reviews: z.array(review).optional(),
  account: obj({
    due: date,
    entries: z.array(payment),
    revision: n,
  }).optional(),
});
const base = obj({ id: key, key, owner, date, ms: n });
const time = obj({
  revision: n,
  entries: z.array(
    base.extend({ note: blank, source: z.enum(["timer", "manual"]) }),
  ),
  timers: z.array(base.extend({ started: at.nullable() })),
});
const workspace = obj({
  version: z.literal(1),
  deals: z.array(deal).min(1),
  notes: z.array(z.array(text).max(0)).length(4),
  template: tasks.min(1),
  studio: tasks.optional(),
  events: z.array(obj({ time: at, id: n, text: label })),
  planRevision: n.optional(),
  time: time.optional(),
  availability: z
    .record(
      z
        .string()
        .refine((k) => /^[012]@/.test(k) && date.safeParse(k.slice(2)).success),
      hours,
    )
    .optional(),
});

import { protectReviews } from "./reviews.ts";
export function readWorkspace(value: unknown, previous?: Data): Data {
  const json = JSON.stringify(value);
  if (!json || new TextEncoder().encode(json).length > 524288)
    throw Error("413");
  const data = workspace.parse(value);
  // Block common contact identifiers and file payloads before any upload.
  JSON.stringify(data, (_, v) => {
    if (
      typeof v === "string" &&
      /@[^\s@.]+\.[^\s@]+|(?:data:[^,]{0,120};base64,|blob:)|(?:^|[^\p{L}\p{N}-])\+?(?:\p{Nd}[ ()-]?){9,15}(?![\p{L}\p{N}-])/iu.test(
        v,
      )
    )
      throw Error("422");
    return v;
  });
  const result = validate(data);
  if (previous) protectReviews(previous, result);
  return result;
}

export function captureDemo(source: Data) {
  const s = structuredClone(source);
  s.notes = s.notes.map(() => []);
  for (const e of s.time?.entries ?? []) e.note = "";
  for (const d of s.deals) {
    d.messages = [];
    for (const e of d.account?.entries ?? [])
      if (e.voided) e.voided.reason = "Reversed";
    for (const r of d.reviews ?? []) { r.privateNote = ""; delete r.followUp; }
    for (const r of d.requests ?? []) {
      if (r.draft) r.draft.offer.privateNote = "";
      for (const v of r.versions) v.privateNote = "";
    }
  }
  return readWorkspace(s);
}
