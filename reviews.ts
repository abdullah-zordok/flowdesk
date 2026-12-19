import type { Data, Deal, Label, Task } from "./domain.ts";
export type Decision = {
  kind: "approved" | "changes";
  at: number;
  comment: string;
};
export type Review = {
  key: string;
  quote: number;
  phase: number;
  version: number;
  at: number | null;
  content: string;
  changes: string;
  privateNote: string;
  followUp?: string;
  classification?: "included" | { request: string };
  decision?: Decision;
};
export type PublicReview = Omit<Review, "privateNote" | "followUp" | "classification">;
type State =
  | "waiting"
  | "working"
  | "ready"
  | "pending"
  | "approved"
  | "changes";
export type ReviewPhase = {
  number: number;
  title: Label;
  output: Label;
  due?: string;
  complete: number;
  count: number;
  status: State;
  versions: PublicReview[];
};
function assert(ok: unknown): asserts ok {
  if (!ok) throw Error("invalid delivery transition");
}
function phases(d: Deal) {
  const q = d.quotes.at(-1)!;
  // Pre-versioning deliveries covered the entire project, even for packages.
  const scoped = d.delivery
    ? []
    : q.lines.flatMap((a, i) =>
        a.scope ? [{ title: a.title, output: a.scope.output, index: i }] : [],
      );
  const base = scoped.length
    ? scoped
    : [
        {
          title: ["تسليم المشروع", "Project handoff"] as Label,
          output: [
            "مخرجات المشروع المتفق عليها",
            "Agreed project deliverables",
          ] as Label,
          index: -1,
        },
      ];
  return [
    ...base,
    ...(d.amendments ?? []).map((a) => ({
      title: a.output,
      output: a.output,
      index: -1 - a.number,
    })),
  ];
}
function belongs(task: Task, index: number, last: boolean) {
  if (task.amendment !== undefined || index < -1)
    return task.amendment !== undefined && index === -1 - task.amendment;
  return (
    index === -1 || task.phase === index || (last && task.phase === undefined)
  );
}
function legacy(d: Deal): Review[] {
  if (!d.delivery || d.reviews?.length) return d.reviews ?? [];
  return [
    {
      key: "legacy-" + d.id + "-" + d.quotes.at(-1)!.v,
      quote: d.quotes.at(-1)!.v,
      phase: 0,
      version: 1,
      at: null,
      content: d.delivery,
      changes: "",
      privateNote: "",
    },
  ];
}
export function overview(d: Deal): ReviewPhase[] {
  if (d.stage !== 3) return [];
  const history = legacy(d),
    stages = phases(d);
  let available = true;
  return stages.map(({ title, output, index }, number) => {
    const tasks = d.tasks.filter((a) =>
      belongs(
        a,
        index,
        number === stages.length - 1 - (d.amendments?.length ?? 0),
      ),
    );
    const complete = tasks.filter((a) => a.status === 2).length;
    const versions = history
      .filter((r) => r.phase === number)
      .map(
        ({ key, quote, phase, version, at, content, changes, decision }) => ({
          key,
          quote,
          phase,
          version,
          at,
          content,
          changes,
          decision: decision && {
            kind: decision.kind,
            comment: decision.comment,
            at: decision.at,
          },
        }),
      );
    const last = versions.at(-1);
    const status: State = d.done
      ? "approved"
      : !available
        ? "waiting"
        : last
          ? (last.decision?.kind ?? "pending")
          : tasks.length && tasks.length === complete
            ? "ready"
            : "working";
    available = status === "approved";
    return {
      title,
      output,
      number,
      count: tasks.length,
      complete,
      versions,
      status,
      due: tasks
        .map((a) => a.due)
        .sort()
        .at(-1),
    };
  });
}
export function frozen(d: Deal, task?: Task) {
  if (d.done || d.delivery) return true;
  if (!d.reviews?.length) return false;
  const stages = phases(d);
  return d.reviews.some((r) =>
    task
      ? belongs(
          task,
          stages[r.phase].index,
          r.phase === stages.length - 1 - (d.amendments?.length ?? 0),
        )
      : r.phase === stages.length - 1,
  );
}
function active(s: Data, id: number, phase: number) {
  const d = s.deals.find((x) => x.id === id);
  assert(
    d && d.stage === 3 && !d.done && d.quotes.at(-1)?.state === "accepted",
  );
  const row = overview(d)[phase];
  assert(row);
  return { d, row };
}
export function publishVersion(
  s: Data,
  id: number,
  phase: number,
  expected: string | null,
  body: { content: string; changes: string; privateNote: string },
) {
  const { d, row } = active(s, id, phase);
  const last = row.versions.at(-1);
  assert(
    (row.status === "ready" || row.status === "changes") &&
      (last?.key ?? null) === expected,
  );
  const [content, changes, privateNote] = [
    body.content,
    body.changes,
    body.privateNote,
  ].map((a) => a.trim());
  assert(
    content &&
      content.length <= 3000 &&
      changes.length <= 600 &&
      privateNote.length <= 1000,
  );
  if (last) assert(content !== last.content.trim() && changes);
  const entry: Review = {
    key: crypto.randomUUID(),
    quote: d.quotes.at(-1)!.v,
    phase,
    version: row.versions.length + 1,
    content,
    changes: last ? changes : "",
    privateNote,
    at: Date.now(),
  };
  d.reviews = [...legacy(d), entry];
  s.events.unshift({
    id,
    time: entry.at!,
    text: [
      "أُتيحت المرحلة " + (phase + 1) + " للمراجعة · V" + entry.version,
      "Stage " + (phase + 1) + " ready for review · V" + entry.version,
    ],
  });
  return entry.key;
}
export function reviewVersion(
  s: Data,
  id: number,
  phase: number,
  key: string,
  kind: Decision["kind"],
  input: string,
) {
  const { d, row } = active(s, id, phase);
  const last = row.versions.at(-1),
    comment = input.trim();
  assert(
    row.status === "pending" &&
      last?.key === key &&
      last.quote === d.quotes.at(-1)!.v,
  );
  assert(
    (kind === "approved" || (kind === "changes" && comment)) &&
      comment.length <= 1000,
  );
  const entries = legacy(d);
  const current = entries.at(-1);
  assert(current && current.key === key && !current.decision);
  const at = Date.now();
  current.decision = { kind, at, comment };
  d.reviews = entries;
  const final = kind === "approved" && phase === phases(d).length - 1;
  if (final) d.done = true;
  const tag = phase + 1 + " · V" + last.version;
  s.events.unshift({
    id,
    time: at,
    text:
      kind === "changes"
        ? ["طُلب تعديل المرحلة " + tag, "Changes requested for phase " + tag]
        : final
          ? [
              "اكتمل استلام المشروع · " + tag,
              "Project handoff approved · " + tag,
            ]
          : ["اعتُمدت المرحلة " + tag, "Approved phase " + tag],
  });
}
export function validateReviews(d: Deal) {
  if (d.reviews === undefined) return;
  assert(Array.isArray(d.reviews) && d.stage === 3);
  const seen = new Set<string>(),
    stages = phases(d);
  let phase = 0,
    version = 1,
    previous: Review | undefined;
  for (const r of d.reviews) {
    assert(
      r.key &&
        typeof r.key === "string" &&
        !seen.has(r.key) &&
        r.quote === d.quotes.at(-1)?.v &&
        r.phase === phase &&
        r.version === version &&
        stages[phase],
    );
    assert(
      (r.followUp === undefined || (typeof r.followUp === "string" && r.followUp.length <= 800)) &&
      typeof r.privateNote === "string" &&
        typeof r.content === "string" &&
        r.content.trim() &&
        typeof r.changes === "string" &&
        (Number.isFinite(r.at) ||
          (r.at === null && d.delivery === r.content && version === 1)),
    );
    assert(!previous || previous.decision);
    if (version > 1)
      assert(r.changes.trim() && previous?.content !== r.content);
    const tasks = d.tasks.filter((a) =>
      belongs(
        a,
        stages[phase].index,
        phase === stages.length - 1 - (d.amendments?.length ?? 0),
      ),
    );
    assert(d.delivery || (tasks.length && tasks.every((a) => a.status === 2)));
    const classification = r.classification;
    if (classification !== undefined) {
      assert(r.decision?.kind === "changes");
      if (classification !== "included") {
        assert(d.requests?.some(x => x.key === classification.request && x.quote === r.quote));
        assert(d.reviews.filter(x => x.classification && x.classification !== "included" &&
          x.classification.request === classification.request).length === 1);
      }
    }
    seen.add(r.key);
    previous = r;
    if (r.decision) {
      const { kind, comment, at } = r.decision;
      assert(
        Number.isFinite(at) && (r.at === null || at >= r.at) &&
          typeof comment === "string" &&
          (kind === "approved" || (kind === "changes" && comment.trim())),
      );
      if (kind === "approved") {
        phase++;
        version = 1;
      } else version++;
    }
  }
  assert(d.done === (phase === stages.length));
}

// Compare the public history, independent of local annotations and JSON key order.
export function protectReviews(before: Pick<Data, "deals">, after: Data) {
  for (const old of before.deals) {
    if (!old.delivery && !old.reviews?.length) continue;
    const next = after.deals.find((d) => d.id === old.id);
    assert(
      next &&
        next.stage === 3 &&
        next.client === old.client &&
        JSON.stringify(next.name) === JSON.stringify(old.name),
    );
    // A pre-versioning approval has no decision row to protect. Never synthesize
    // one or reopen it. A pending legacy submission can still be reviewed.
    assert(next.delivery === old.delivery && next.response === old.response);
    if (old.delivery && !old.reviews?.length) {
      if (old.done) assert(next.done && !next.reviews?.length);
      else if (next.done) assert(next.reviews?.at(-1)?.decision?.kind === "approved");
    }
    const entries = legacy(next);
    legacy(old).forEach((r, i) => {
      const n = entries[i];
      assert(
        n &&
          n.key === r.key &&
          n.quote === r.quote &&
          n.phase === r.phase &&
          n.version === r.version &&
          n.at === r.at &&
          n.content === r.content &&
          n.changes === r.changes,
      );
      if (r.decision)
        assert(
          n.decision?.kind === r.decision.kind &&
            n.decision.at === r.decision.at &&
            n.decision.comment === r.decision.comment,
        );
    });
  }
}
export function annotate(d: Deal, key: string, previous: string, text: string) {
  const row = d.reviews?.find((x) => x.key === key);
  assert(
    row && row.at !== null &&
      row.quote === d.quotes.at(-1)?.v &&
      (row.followUp ?? "") === previous &&
      text.length <= 800,
  );
  row.followUp = text.trim();
}

// No live balance, task details, notes or request history belong on an approval record.
export function handoff(d: Deal, key: string, quote: number) {
  if (
    d.stage !== 3 ||
    d.quotes.at(-1)?.state !== "accepted" ||
    d.quotes.at(-1)?.v !== quote
  )
    return null;
  const r = d.reviews?.find((x) => x.key === key && x.quote === quote);
  if (r?.decision?.kind !== "approved") return null;
  return {
    project: d.name,
    client: d.client,
    id: d.id,
    quote,
    phase: r.phase,
    version: r.version,
    submitted: r.at,
    approved: r.decision.at,
    content: r.content,
    changes: r.changes,
    comment: r.decision.comment,
  };
}
