import { isDeepStrictEqual as same } from "node:util";
import {
  clients,
  balance,
  day,
  latest,
  progress,
  total,
  type Deal,
} from "../domain.ts";
import { agingBand } from "../aging.ts";
import { readWorkspace } from "../workspace.ts";
import { tables as names } from "./config.ts";

function check(ok: unknown): asserts ok {
  if (!ok) throw Error("Invalid workspace");
}

function ledger(d: Deal, prior?: Deal) {
  const a = d.account,
    old = prior?.account;
  if (prior) {
    check(d.client === prior.client && same(prior.quotes, d.quotes));
    check(
      same(
        prior.amendments ?? [],
        (d.amendments ?? []).slice(0, prior.amendments?.length ?? 0),
      ),
    );
    for (const r of prior.requests ?? [])
      if (r.decision)
        check(
          same(
            r,
            d.requests?.find((x) => x.key === r.key),
          ),
        );
    check(d.tasks.length >= prior.tasks.length);
  }
  if (old) {
    check(a && a.entries.length >= old.entries.length);
    let changes =
      Number(old.due !== a.due) + a.entries.length - old.entries.length;
    a.entries.forEach((p, i) => {
      const prev = old.entries[i];
      if (prev)
        check(
          p.ref === prev.ref &&
            p.amount === prev.amount &&
            p.time === prev.time &&
            (!prev.voided || same(prev.voided, p.voided)),
        );
      if (p.voided && !prev?.voided) changes++;
    });
    check(a.revision >= old.revision + changes);
  }
  if (a) {
    check(
      a.revision >= a.entries.length + a.entries.filter((p) => p.voided).length,
    );
    for (const p of a.entries) if (p.voided) check(p.voided.time >= p.time);
  }
}

export function project(
  input: unknown,
  previous: unknown | null,
): { state: unknown; tables: Record<string, unknown[]> } {
  const saved = previous === null ? undefined : readWorkspace(previous);
  const state = readWorkspace(input, saved);
  const prior = saved?.deals.filter((d) => d.stage === 3) ?? [];
  const tables: Record<string, unknown[]> = Object.fromEntries(
    names.map((k) => [k, []]),
  );
  const today = day();
  const totals = clients.map((name, id) => ({
    id,
    name,
    outstanding: 0,
    overdue: 0,
  }));
  tables.clients = totals;
  tables.activity_logs = state.events.map(({ time, id, text }, i) => ({
    id: i,
    dealId: id,
    time,
    text,
  }));
  const addTasks = (id: number | null, tasks: Deal["tasks"]) =>
    tasks.forEach((t, index) => {
      if (t.dep !== -1) {
        const parent = tasks[t.dep];
        check(
          parent.due <= t.due &&
            (parent.workDay ?? parent.due) <=
              (t.parts?.[0].date ?? t.workDay ?? t.due),
        );
      }
      tables.tasks.push({
        ...t,
        id: (id ?? 0) + "-" + index,
        projectId: id,
        dependency: t.dep === -1 ? null : (id ?? 0) + "-" + t.dep,
      });
    });
  addTasks(null, state.studio ?? []);
  for (const old of prior)
    check(state.deals.some((d) => d.id === old.id && d.stage === 3));
  for (const d of state.deals) {
    const { id, name, client, stage, archived, owner, date } = d;
    const q = latest(d);
    for (const v of d.quotes) {
      if (v !== q) check(v.state !== "accepted" && v.state !== "draft");
      const keys = v.lines.flatMap((line) =>
        line.lineId ? [line.lineId] : [],
      );
      check(new Set(keys).size === keys.length);
    }
    tables.deals.push({
      id,
      name,
      client,
      stage,
      archived,
      owner,
      date,
      value: d.value,
    });
    if (stage !== 3) {
      check(!d.tasks.length && !d.done && !d.account);
      continue;
    }
    check(q && d.tasks.length && (!d.done || progress(d.tasks) === 100));
    const phases = q.lines.flatMap((l, i) => l.scope?.steps.map(() => i) ?? []);
    check(
      same(
        phases,
        d.tasks.flatMap((t) => (t.phase === undefined ? [] : [t.phase])),
      ),
    );
    ledger(
      d,
      prior.find((x) => x.id === id),
    );
    const { amount, paid, remaining, due } = balance(d);
    check(amount === d.value && Number.isSafeInteger(amount) && remaining >= 0);
    const days = due ? (Date.parse(today) - Date.parse(due)) / 86400000 : null;
    const band = archived
      ? "archived"
      : !remaining
        ? "settled"
        : agingBand(days);
    if (!archived) {
      const row = totals[client];
      row.outstanding += remaining;
      if (days !== null && days > 0) row.overdue += remaining;
      check(Number.isSafeInteger(row.outstanding));
    }
    tables.projects.push({
      id,
      client,
      name,
      done: d.done,
      archived,
      progress: progress(d.tasks),
      taskCount: d.tasks.length,
    });
    addTasks(id, d.tasks);
    tables.contracts.push({
      id,
      client,
      projectId: id,
      version: q.v,
      base: total(q),
      amendments: d.amendments ?? [],
      amount,
    });
    tables.invoices.push({
      id,
      client,
      contractId: id,
      amount,
      paid,
      remaining,
      due: due ?? null,
      asOf: today,
      band,
      daysOverdue: remaining && !archived ? Math.max(0, days ?? 0) : 0,
    });
    for (const p of d.account?.entries ?? [])
      tables.payments.push({
        invoiceId: id,
        ref: p.ref,
        amount: p.amount,
        time: p.time,
        reversedAt: p.voided?.time ?? null,
      });
  }
  check(Object.values(tables).reduce((n, a) => n + a.length, 0) <= 2500);
  return { state: JSON.parse(JSON.stringify(state)), tables };
}
