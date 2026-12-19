import { matches, ordered, type Allocation } from "./impact.ts";
import {
  day,
  latest,
  total,
  log,
  type Data,
  type Deal,
  type Label,
} from "./domain.ts";
type Basis = {
  scope: Label[];
  tasks: Label[];
  hours: number;
  cost: number;
  due: string;
};
export type Offer = {
  plan?: Allocation;
  output: string;
  steps: { title: string; hours: number }[];
  price: number;
  due: string;
  dep: number;
  owner: number;
  privateNote: string;
};
export type Edition = Offer & { key: string; at: number; before: Basis };
export type Request = {
  draft?: { key: string; at: number; offer: Offer; rawPrice?: string };
  number?: number;
  key: string;
  quote: number;
  by: "client" | "team";
  at: number;
  description: string;
  versions: Edition[];
  decision?: { key: string; accepted: boolean; at: number; comment: string };
};
export type Amendment = {
  request: string;
  key: string;
  number: number;
  at: number;
  output: string;
  price: number;
  hours: number;
  due: string;
};
function ensure(value: unknown): asserts value {
  if (!value) throw Error("Invalid scope change");
}
const valid = (v: string, n = 500) =>
  typeof v === "string" && v.trim().length > 0 && v.length <= n;
export const contract = (d: Deal) =>
  total(latest(d)!) + (d.amendments ?? []).reduce((n, a) => n + a.price, 0);
export const increase = (v: Pick<Offer, "steps">) =>
  v.steps.reduce((n, a) => n + a.hours, 0);
export function basis(d: Deal): Basis {
  const extras = d.amendments ?? [];
  return {
    scope: [
      ...latest(d)!.lines.map((l) => l.title),
      ...extras.map((a) => a.output),
    ],
    tasks: d.tasks.map((t) => t.title),
    hours: extras.reduce((n, a) => n + a.hours, 0),
    cost: contract(d),
    due:
      [...d.tasks.map((t) => t.due), ...extras.map((a) => a.due)]
        .sort()
        .at(-1) ?? d.date,
  };
}
export function publicRequests(d: Deal) {
  return (d.requests ?? []).map(
    ({ key, quote, by, at, description, decision, versions, number }, i) => ({
      number: number ?? i + 1,
      key,
      quote,
      by,
      at,
      description,
      decision,
      versions: versions.map(
        ({ key, at, output, steps, price, due, before, dep }) => ({
          key,
          at,
          output,
          price,
          due,
          before,
          dep,
          steps: steps.map(({ title, hours }) => ({ title, hours })),
        }),
      ),
    }),
  );
}
export function revision(d: Deal) {
  const last = d.requests?.at(-1);
  return JSON.stringify([
    last?.key,
    last?.versions.at(-1)?.key,
    last?.decision?.key,
    basis(d),
    d.tasks.map((t) => [t.due, t.dep]),
    latest(d)?.v,
    d.done,
  ]);
}
function current(s: Data, id: number, token: string) {
  const d = s.deals.find((d) => d.id === id);
  ensure(
    d &&
      d.stage === 3 &&
      !d.archived &&
      !d.delivery &&
      latest(d)?.state === "accepted" &&
      revision(d) === token,
  );
  return d;
}
export function requestScope(
  s: Data,
  id: number,
  token: string,
  by: Request["by"],
  description: string,
) {
  const d = current(s, id, token),
    last = d.requests?.at(-1);
  ensure(
    (!last || last.decision) &&
      valid(description) &&
      (by === "client" || by === "team"),
  );
  (d.requests ??= []).push({
    key: crypto.randomUUID(),
    number: d.requests!.length + 1,
    at: Date.now(),
    quote: latest(d)!.v,
    by,
    description: description.trim(),
    versions: [],
  });
  log(s, id, ["طُلب تغيير النطاق", "Scope change requested"]);
}
export function storeDraft(
  s: Data,
  id: number,
  token: string,
  actor: number,
  expected: string | undefined,
  offer: Offer,
  rawPrice?: string,
) {
  const d = current(s, id, token),
    last = d.requests?.at(-1);
  ensure(actor === 0 && last && !last.decision && last.draft?.key === expected);
  ensure(
    offer.steps.length > 0 &&
      offer.steps.length <= 6 &&
      offer.steps.every(
        (a) => a.title.length <= 120 && Number.isFinite(a.hours),
      ) &&
      offer.output.length <= 200 &&
      offer.privateNote.length <= 500,
  );
  last.draft = {
    key: crypto.randomUUID(),
    at: Date.now(),
    rawPrice,
    offer: structuredClone(offer),
  };
}
function checkOffer(v: Offer, n: number) {
  if (v.plan)
    ensure(ordered(v, v.plan.slots) && typeof v.plan.signature === "string");
  ensure(
    valid(v.output, 200) &&
      Number.isInteger(v.dep) &&
      v.dep >= -1 &&
      v.dep < n &&
      [0, 1, 2].includes(v.owner) &&
      typeof v.privateNote === "string" &&
      v.privateNote.length <= 500,
  );
  ensure(
    Array.isArray(v.steps) &&
      v.steps.length > 0 &&
      v.steps.length <= 6 &&
      v.steps.every(
        (a) =>
          valid(a.title, 120) &&
          Number.isInteger(a.hours * 4) &&
          a.hours > 0 &&
          a.hours <= 24,
      ),
  );
  ensure(
    Number.isSafeInteger(v.price) &&
      v.price >= 0 &&
      v.price <= 100000000 &&
      day(0, Date.parse(v.due)) === v.due,
  );
}
export function propose(
  s: Data,
  id: number,
  token: string,
  actor: number,
  input: Offer,
  expectedDraft?: string,
) {
  const d = current(s, id, token),
    last = d.requests?.at(-1),
    before = basis(d);
  ensure(
    actor === 0 &&
      last &&
      !last.decision &&
      last.draft?.key === expectedDraft &&
      matches(s, d, input),
  );
  checkOffer(input, d.tasks.length);
  ensure(input.due >= before.due && input.due >= day());
  const v = {
    ...structuredClone(input),
    before,
    key: crypto.randomUUID(),
    at: Date.now(),
  };
  delete last.draft;
  last.versions.push(v);
  log(s, id, [
    "اقتراح تغيير النطاق · V" + last.versions.length,
    "Scope proposal · V" + last.versions.length,
  ]);
}
export function decideScope(
  s: Data,
  id: number,
  token: string,
  key: string,
  accepted: boolean,
  comment: string,
) {
  const d = current(s, id, token),
    r = d.requests?.at(-1),
    v = r?.versions.at(-1);
  ensure(
    r &&
      v &&
      !r.decision &&
      key === v.key &&
      typeof accepted === "boolean" &&
      valid(comment),
  );
  const at = Date.now();
  if (accepted) {
    ensure(
      JSON.stringify(v.before) === JSON.stringify(basis(d)) && v.due >= day(),
    );
    checkOffer(v, d.tasks.length);
    ensure(matches(s, d, v));
    const number = (d.amendments?.length ?? 0) + 1;
    (d.amendments ??= []).push({
      number,
      key,
      request: r.key,
      at,
      price: v.price,
      hours: increase(v),
      due: v.due,
      output: v.output,
    });
    v.steps.forEach((step, i) =>
      d.tasks.push({
        title: step.title,
        hours: step.hours,
        due: v.due,
        owner: v.plan?.slots[i].owner ?? v.owner,
        ...(v.plan
          ? {
              workDay: v.plan.slots[i].date,
              ...(v.plan.slots[i].parts
                ? { parts: structuredClone(v.plan.slots[i].parts) }
                : {}),
            }
          : {}),
        status: 0,
        dep: i ? d.tasks.length - 1 : v.dep,
        amendment: number,
      }),
    );
    d.done = false;
    d.value = contract(d);
    if (d.account) d.account.revision++;
  }
  delete r.draft;
  r.decision = { key, at, accepted, comment: comment.trim() };
  log(
    s,
    id,
    accepted
      ? ["اعتُمد ملحق النطاق", "Scope amendment accepted"]
      : ["رُفض اقتراح النطاق", "Scope proposal declined"],
  );
}
export function validateScope(d: Deal) {
  if (!d.requests && !d.amendments) {
    ensure(!d.tasks.some((a) => a.amendment !== undefined));
    return;
  }
  ensure(
    d.stage === 3 &&
      Array.isArray(d.requests) &&
      (!d.amendments || Array.isArray(d.amendments)),
  );
  let count = 0,
    requestNumber = 1,
    cost = total(latest(d)!),
    hours = 0;
  let lastDeadline = "";
  const seen = new Set<string>();
  const unique = (key: string) => {
    ensure(valid(key) && !seen.has(key));
    seen.add(key);
  };
  for (const r of d.requests) {
    unique(r.key);
    if (r.draft) {
      unique(r.draft.key);
      ensure(
        !r.decision &&
          Number.isFinite(r.draft.at) &&
          Array.isArray(r.draft.offer.steps) &&
          r.draft.offer.steps.length >= 1 &&
          r.draft.offer.steps.length <= 6,
      );
    }
    ensure(r.number === undefined || r.number === requestNumber);
    requestNumber++;
    ensure(
      r.quote === latest(d)?.v &&
        valid(r.description) &&
        ["client", "team"].includes(r.by) &&
        Number.isFinite(r.at) &&
        Array.isArray(r.versions),
    );
    for (const v of r.versions) {
      unique(v.key);
      checkOffer(v, v.before.tasks.length);
      ensure(
        Number.isFinite(v.at) &&
          v.due >= v.before.due &&
          Array.isArray(v.before.scope) &&
          Array.isArray(v.before.tasks) &&
          Number.isSafeInteger(v.before.cost) &&
          v.before.cost === cost &&
          v.before.due >= lastDeadline &&
          v.before.hours === hours,
      );
    }
    const v = r.versions.at(-1);
    if (!r.decision) {
      ensure(r === d.requests.at(-1));
      continue;
    }
    ensure(
      v &&
        v.key === r.decision.key &&
        typeof r.decision.accepted === "boolean" &&
        valid(r.decision.comment) &&
        Number.isFinite(r.decision.at),
    );
    if (!r.decision.accepted) continue;
    const a = d.amendments?.[count++];
    ensure(
      a &&
        a.number === count &&
        a.request === r.key &&
        a.key === v.key &&
        a.output === v.output &&
        a.at === r.decision.at &&
        a.price === v.price &&
        a.due === v.due &&
        a.hours === increase(v) &&
        d.tasks.filter((t) => t.amendment === count).length === v.steps.length,
    );
    cost += a.price;
    hours += a.hours;
    lastDeadline = a.due;
    ensure(Number.isSafeInteger(cost));
  }
  ensure(
    count === (d.amendments?.length ?? 0) &&
      d.tasks.every(
        (t) =>
          t.amendment === undefined ||
          (Number.isInteger(t.amendment) &&
            t.amendment > 0 &&
            t.amendment <= count),
      ),
  );
}

/** Rebuild monetary history from the signed quote and immutable decisions.
 * Serial numbers on older requests follow their original append order. */
export function statement(d: Deal) {
  const signed = total(latest(d)!);
  const approved = basis(d);
  let running = signed;
  const amendments = new Map((d.amendments ?? []).map((a) => [a.request, a]));
  const entries = publicRequests(d).map((r) => {
    const edition = r.versions.at(-1);
    const amendment = amendments.get(r.key);
    const prior = running;
    if (amendment) running += amendment.price;
    return {
      number: r.number,
      amendment: amendment?.number,
      at: r.decision?.at ?? edition?.at ?? r.at,
      price: edition?.price,
      output: edition?.output ?? r.description,
      accepted: r.decision?.accepted,
      version: r.versions.length,
      prior,
      total: running,
      due: amendment?.due ?? edition?.before.due,
    };
  });
  const last = d.requests?.at(-1);
  const proposal = !last?.decision ? last?.versions.at(-1) : undefined;
  const pending = proposal
    ? {
        price: proposal.price,
        cost: running + proposal.price,
        due: proposal.due,
        tasks: proposal.steps.length,
        stale:
          proposal.due < day() ||
          JSON.stringify(approved) !== JSON.stringify(proposal.before),
      }
    : undefined;
  return { signed, approved, entries, pending };
}

export function classifyFeedback(
  s: Data,
  id: number,
  token: string,
  actor: number,
  key: string,
  choice:
    | "included"
    | "undo"
    | { price: number; due: string; description: string }
    | { cancel: string },
) {
  const d = current(s, id, token);
  const r = d.reviews?.find((x) => x.key === key);
  ensure(
    !actor && r && r.decision?.kind === "changes" && r.quote === latest(d)?.v,
  );
  const last = d.requests?.at(-1);
  if (typeof choice === "object" && "cancel" in choice) {
    ensure(
      last &&
        r.classification &&
        r.classification !== "included" &&
        last.key === r.classification.request &&
        !last.decision &&
        !last.versions.length &&
        last.draft?.key === choice.cancel,
    );
    d.requests!.pop();
    delete r.classification;
    log(s, id, ["أُلغيت مسودة التغيير", "Change draft cancelled"]);
    return;
  }
  ensure(d.reviews?.at(-1) === r);
  if (choice === "undo") {
    ensure(r.classification === "included");
    delete r.classification;
    return;
  }
  ensure(!r.classification);
  if (choice === "included") {
    r.classification = choice;
    return;
  }
  ensure(
    Number.isSafeInteger(choice.price) &&
      choice.price > 0 &&
      choice.price <= 100000000 &&
      choice.due >= basis(d).due &&
      choice.due >= day() &&
      /^\d{4}-\d\d-\d\d$/.test(choice.due) &&
      new Date(choice.due).toISOString().slice(0, 10) === choice.due,
  );
  requestScope(s, id, token, "team", choice.description);
  r.classification = { request: d.requests!.at(-1)!.key };
  storeDraft(s, id, revision(d), actor, undefined, {
    output: choice.description.trim().slice(0, 200),
    steps: [{ title: "", hours: 1 }],
    price: choice.price,
    due: choice.due,
    owner: d.owner,
    dep: d.tasks.length - 1,
    privateNote: "",
  });
}
