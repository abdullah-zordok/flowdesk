import test from "node:test";
import assert from "node:assert/strict";
import {
  seed,
  validate,
  save,
  fresh,
  total,
  subtotal,
  decide,
  portal,
  progress,
  updateTask,
  day,
} from "../domain.ts";
test("minor units, rounding and limits", () => {
  assert.equal(total(fresh()), 54000);
  assert.equal(subtotal({ title: "A", qty: 50, price: 1 }), 1);
  for (const off of [-1, 101, 1.1])
    assert.throws(() => total({ ...fresh(), off }));
  assert.throws(() => subtotal({ title: "A", qty: 1.2, price: 100 }));
});
test("accept only once, freeze version, reject cycles and blocked tasks", () => {
  const s = validate(seed()),
    d = s.deals[0];
  save(s, d, fresh(), true);
  decide(s, d, 1);
  assert.throws(() => decide(s, d, 1));
  assert.throws(() => save(s, d, { ...fresh(), v: 2 }, true));
  assert.equal(d.tasks.length, 4);
  const change = (i, fields) =>
    updateTask(d.tasks, i, { ...d.tasks[i], ...fields });
  assert.throws(() => change(0, { dep: 3 }));
  assert.throws(() => change(1, { status: 2 }));
  change(0, { status: 2 });
  change(1, { status: 2 });
  assert.equal(progress(d.tasks), 50);
  assert.throws(() => change(0, { status: 0 }));
  assert.equal(progress([]), null);
});
test("expired, changed, replaced and private fields", () => {
  const s = seed(),
    d = s.deals[2];
  assert.throws(() => decide(s, s.deals[3], 1));
  decide(s, d, 1, "Revise");
  assert.throws(() => decide(s, d, 1));
  save(s, d, { ...fresh(), v: 2 }, false);
  assert.equal(portal(d), null);
  save(s, d, { ...fresh(), v: 2 }, true);
  assert.throws(() => decide(s, d, 1));
  d.messages.push("private");
  assert.ok(!JSON.stringify(portal(d)).includes("private"));
});
test("storage and Riyadh midnight", () => {
  assert.equal(day(0, Date.parse("2026-12-12T21:00:00Z")), "2026-12-13");
  assert.throws(() => validate({ ...seed(), version: 0 }));
});
import { period, month, slots, reschedule, calendarFile } from "../schedule.ts";
import { transition } from "../domain.ts";
test("calendar boundaries and week", () => {
  assert.equal(month("2024-01-31", 1), "2024-02-01");
  assert.equal(period("2024-02-29", true)[0], "2024-02-25");
  assert.ok(period("2024-02-12", false).includes("2024-02-29"));
  assert.equal(month("2026-12-12", 1), "2027-01-01");
});
test("reject shifted dependencies, other owner, stale undo and export private data", () => {
  const data = seed(),
    ref = slots(data).find((x) => x.key === "5-0");
  assert.throws(() => reschedule(data, ref, day(4), 0));
  assert.throws(() => reschedule(data, ref, day(1), 2));
  const moved = reschedule(data, ref, day(1), 0);
  assert.throws(() => reschedule(data, ref, day(2), 0));
  const undo = reschedule(data, moved, ref.date, 0);
  assert.equal(undo.date, ref.date);
  const file = calendarFile(
    [{ ...ref, title: "أ".repeat(100) + "\nX-TEST:1", note: "PRIVATE" }],
    (x) => x,
  );
  assert.ok(!file.includes("PRIVATE") && !file.includes("\nX-TEST"));
  assert.ok(file.split("\r\n").every((line) => Buffer.byteLength(line) <= 75));
});
test("history starts at known stage, skips repeated edits", () => {
  const data = seed(),
    d = data.deals[0],
    start = d.since;
  assert.deepEqual(d.history, []);
  transition(d, 0);
  transition(d, 0);
  save(data, d, fresh(), true);
  decide(data, d, 1);
  assert.deepEqual(
    d.history.map((a) => a.stage),
    [1, 0, 2],
  );
  assert.equal(d.history[0].start, start);
  assert.throws(() => transition(d, 4));
});
import { accountAction, balance, parseMoney } from "../domain.ts";
import { insert, services, milestones } from "../catalog.ts";
function bundleSale() {
  const s = seed(),
    d = s.deals[0],
    q = insert(fresh(), "kit", 0);
  save(s, d, q, true);
  decide(s, d, 1);
  return { s, d, q };
}
test("package snapshot, milestone duration and scoped service", () => {
  const { s, d, q } = bundleSale();
  assert.equal(total(q), 600000);
  assert.equal(d.tasks.length, 6);
  assert.equal(d.tasks.at(-1).due, day(8));
  assert.equal(milestones(q, d.tasks).length, 3);
  assert.equal(insert(q, "service", 3).lines.length, 4);
  q.lines[0].scope.days = 99;
  assert.equal(d.quotes[0].lines[0].scope.days, 2);
  assert.equal(services[0].scope.days, 2);
  assert.throws(() => decide(s, d, 1));
  validate(s);
});
test("partial payments, stale transaction, duplicate, overflow, reversal, redaction", () => {
  const { s, d } = bundleSale();
  const post = (rev, ref, amount) =>
    accountAction(s, d.id, rev, { kind: "post", ref, amount });
  assert.equal(parseMoney("1.01"), 101);
  assert.equal(parseMoney("1.001"), 0);
  for (const x of [0, -1, 2.1, 600001]) assert.throws(() => post(0, "ABC", x));
  post(0, "REF-A", 200000);
  assert.equal(balance(d).remaining, 400000);
  assert.throws(() => post(1, "ref-a", 1));
  assert.throws(() => post(0, "REF-B", 1));
  post(1, "REF-B", 400000);
  assert.equal(balance(d).remaining, 0);
  const reverse = (rev) =>
    accountAction(s, d.id, rev, {
      kind: "void",
      ref: "REF-A",
      reason: "PRIVATE_NOTE",
    });
  reverse(2);
  assert.throws(() => reverse(3));
  assert.throws(() => post(3, "REF-A", 1));
  assert.equal(balance(d).remaining, 200000);
  const payload = JSON.stringify(portal(d));
  assert.ok(!/REF-A|PRIVATE_NOTE|owner|messages|entries/.test(payload));
  validate(s);
});
test("legacy record stays intact, no fabricated date or payments", () => {
  const s = seed(),
    d = s.deals[4];
  delete d.account;
  delete d.history;
  const before = JSON.stringify(s);
  validate(s);
  assert.equal(JSON.stringify(s), before);
  assert.equal(balance(d).due, undefined);
  accountAction(s, d.id, -1, { kind: "due", date: day(-1) });
  assert.ok(balance(d).late);
  assert.throws(() =>
    accountAction(s, d.id, -1, { kind: "due", date: day(2) }),
  );
  assert.throws(() => accountAction(s, 1, -1, { kind: "due", date: day(2) }));
  validate(s);
});
import { overview, reviewVersion, publishVersion, frozen } from "../reviews.ts";
const handoff = (content, changes = "") => ({
  content,
  changes,
  privateNote: "PRIVATE_FEEDBACK",
});
test("phase review requires finished tasks, current version and prior approval", () => {
  const { s, d } = bundleSale();
  const send = (n, key, body) => publishVersion(s, d.id, n, key, body);
  assert.throws(() => send(0, null, handoff("Draft")));
  d.tasks.forEach((a) => (a.status = 2));
  assert.throws(() => send(1, null, handoff("Skipped")));
  const first = send(0, null, handoff("Flow one"));
  assert.ok(frozen(d, d.tasks[0]));
  assert.ok(!frozen(d, d.tasks[2]));
  assert.throws(() => send(0, null, handoff("Concurrent")));
  assert.throws(() => reviewVersion(s, d.id, 0, first, "changes", "  "));
  reviewVersion(s, d.id, 0, first, "changes", "Add search");
  assert.throws(() => reviewVersion(s, d.id, 0, first, "approved", ""));
  assert.throws(() => send(0, first, handoff("Flow one", "Changed")));
  assert.throws(() => send(0, first, handoff("Flow two")));
  const second = send(0, first, handoff("Flow two", "Added search"));
  assert.throws(() => reviewVersion(s, d.id, 0, first, "approved", "Old"));
  assert.throws(() =>
    reviewVersion(s, d.id, 1, second, "approved", "Wrong phase"),
  );
  assert.equal(overview(d)[0].status, "pending");
  reviewVersion(s, d.id, 0, second, "approved", "OK");
  assert.equal(d.done, false);
  assert.equal(overview(d)[1].status, "ready");
  assert.throws(() =>
    reviewVersion(s, d.id, 0, second, "approved", "duplicate"),
  );
  assert.equal(overview(d)[0].versions[0].decision.comment, "Add search");
  assert.ok(!JSON.stringify(portal(d)).includes("PRIVATE_FEEDBACK"));
  for (const i of [1, 2]) {
    const key = send(i, null, handoff("Phase " + i));
    reviewVersion(s, d.id, i, key, "approved", "");
  }
  assert.equal(d.done, true);
  assert.equal(d.reviews.length, 4);
  assert.ok(overview(d).every((x) => x.status === "approved"));
  assert.ok(frozen(d));
  validate(s);
  const damaged = structuredClone(s);
  damaged.deals[0].reviews[1].version = 10;
  assert.throws(() => validate(damaged));
});
test("existing handoffs stay readable without synthetic decisions or timestamps", () => {
  const s = seed(),
    d = s.deals[5];
  d.delivery = "Old handoff";
  d.response = "Old feedback";
  d.done = true;
  const before = JSON.stringify(d);
  const a = overview(d)[0];
  assert.equal(a.status, "approved");
  assert.equal(a.versions[0].at, null);
  assert.equal(a.versions[0].decision, undefined);
  assert.throws(() =>
    reviewVersion(s, d.id, 0, a.versions[0].key, "approved", ""),
  );
  assert.equal(JSON.stringify(d), before);
  d.done = false;
  reviewVersion(s, d.id, 0, a.versions[0].key, "changes", "Add text");
  const key = publishVersion(
    s,
    d.id,
    0,
    a.versions[0].key,
    handoff("New handoff", "Added text"),
  );
  reviewVersion(s, d.id, 0, key, "approved", "");
  assert.equal(portal(d).response, "Old feedback");
  assert.equal(d.done, true);
  validate(s);
});

import {
  commit,
  revert,
  cell,
  stamp,
  obstacle,
  jobs,
  suggest,
  when,
} from "../workload.ts";
test("workload: capacity, days off, pinned, closed, permission, stale and undo", (t) => {
  // Anchor the fixture to Sunday so relative client deadlines do not overlap studio tasks.
  t.mock.method(Date, "now", () => Date.UTC(2026, 11, 13, 9));
  const s = seed(),
    rows = jobs(s),
    j = rows[0],
    date = when(j.task),
    start = stamp(s);
  assert.equal(cell(s, { date, owner: 0 }).free, -2);
  assert.equal(obstacle(s, j, { date: j.task.due, owner: 1 }), "off");
  assert.equal(obstacle(s, rows[1], { date, owner: 2 }), "full");
  const move = { kind: "move", key: j.key, owner: 1, date };
  assert.throws(() => commit(s, 1, start, move));
  for (const key of ["0-13", "6-0"])
    assert.throws(() =>
      commit(s, 0, start, { kind: "estimate", key, hours: 1 }),
    );
  const undo = commit(s, 0, start, move);
  validate(s);
  assert.equal(cell(s, { date, owner: 0 }).free, 1);
  assert.throws(() => commit(s, 0, start, move));
  revert(s, 0, undo);
  assert.throws(() => revert(s, 0, undo));
  assert.equal(cell(s, { date, owner: 0 }).free, -2);
  const rev = commit(s, 0, stamp(s), {
    kind: "capacity",
    date,
    owner: 1,
    hours: 0,
  });
  assert.throws(() => commit(s, 0, stamp(s), move));
  commit(s, 0, stamp(s), { kind: "estimate", key: j.key, hours: 1.25 });
  assert.throws(() => revert(s, 0, rev));
});
test("legacy planning, internal dates, dependencies and public projection", () => {
  const s = seed(),
    d = s.deals[4];
  delete s.studio;
  delete s.availability;
  d.tasks.forEach((a) => delete a.hours);
  validate(s);
  const before = portal(d),
    j = jobs(s)[1],
    date = when(j.task);
  assert.equal(cell(s, { owner: 1, date }).unknown, 1);
  assert.equal(suggest(s, j), undefined);
  commit(s, 0, stamp(s), { kind: "estimate", key: j.key, hours: 2 });
  assert.equal(obstacle(s, j, { owner: 1, date: day(-3) }), "dependency");
  assert.equal(obstacle(s, j, { owner: 1, date: day(4) }), "deadline");
  const target = { owner: 2, date: day(1) };
  commit(s, 0, stamp(s), { kind: "capacity", ...target, hours: 6 });
  commit(s, 0, stamp(s), { kind: "move", key: j.key, ...target });
  assert.equal(j.task.workDay, day(1));
  assert.deepEqual(portal(d), before);
  validate(s);
});
import { track, snapshot, tick } from "../time.ts";
test("single persisted timer per member, stale tabs, pause resume and closure", () => {
  const s = seed(),
    key = "5-0",
    now = Date.now(),
    initial = snapshot(s, key);
  const run = (kind, offset = 0) =>
    track(s, key, 0, snapshot(s, key), { kind }, now + offset);
  run("start");
  assert.throws(() => track(s, key, 0, initial, { kind: "start" }));
  assert.throws(() =>
    track(s, "0-0", 0, snapshot(s, "0-0"), { kind: "start" }),
  );
  assert.throws(() =>
    track(s, "6-0", 0, snapshot(s, "6-0"), { kind: "start" }),
  );
  assert.throws(() =>
    track(s, "5-1", 0, snapshot(s, "5-1"), { kind: "start" }),
  );
  const clone = validate(structuredClone(s));
  assert.equal(tick(clone.time.timers[0], now + 5000), 5000);
  clone.deals[4].tasks[0].status = 2;
  assert.throws(() => validate(clone));
  run("pause", 2500);
  assert.equal(tick(s.time.timers[0], now + 8500), 2500);
  run("resume", 9000);
  run("finish", 10500);
  assert.equal(s.time.entries[0].ms, 4000);
  assert.throws(() => run("finish", 11000));
  validate(s);
});
test("manual corrections, duplicate and stale guard, no pricing or portal changes", () => {
  const s = seed(),
    key = "5-0",
    d = s.deals[4],
    before = structuredClone(portal(d)),
    original = JSON.stringify(d.quotes);
  const add = { kind: "manual", date: day(), ms: 120000, note: "PRIVATE_TIME" };
  const log = (a) => track(s, key, 0, snapshot(s, key), a);
  assert.throws(() => track(s, key, 1, snapshot(s, key), add));
  assert.throws(() => log({ ...add, date: day(1) }));
  log(add);
  assert.throws(() => log(add));
  const v = snapshot(s, key),
    id = s.time.entries[0].id;
  log({ ...add, id, ms: 60000 });
  assert.throws(() => track(s, key, 0, v, { ...add, id }));
  assert.equal(s.time.entries.length, 1);
  assert.equal(s.time.entries[0].ms, 60000);
  assert.equal(JSON.stringify(d.quotes), original);
  assert.deepEqual(portal(d), before);
  validate(s);
});
import {
  requestScope,
  propose,
  decideScope,
  revision,
  contract,
} from "../scope.ts";
const makeOffer = () => ({
  output: "Guide",
  steps: [
    { title: "Edit", hours: 3 },
    { title: "Export", hours: 1.5 },
  ],
  price: 50000,
  owner: 1,
  dep: 3,
  due: day(10),
  privateNote: "PRIVATE_SCOPE",
});
test("proposals and declines are inert, stale editions rejected, amendment only once", () => {
  const s = seed(),
    d = s.deals[4],
    before = structuredClone(d),
    amount = contract(d);
  track(s, "5-0", 0, snapshot(s, "5-0"), { kind: "start" });
  const timers = structuredClone(s.time);
  const start = () => requestScope(s, 5, revision(d), "client", "Guide");
  start();
  assert.throws(start);
  assert.throws(() => propose(s, 5, revision(d), 1, makeOffer()));
  assert.throws(() =>
    propose(s, 5, revision(d), 0, { ...makeOffer(), due: day() }),
  );
  const offer = () => {
    propose(s, 5, revision(d), 0, makeOffer());
    return d.requests.at(-1).versions.at(-1).key;
  };
  const one = offer(),
    stale = revision(d),
    two = offer();
  assert.throws(() => decideScope(s, 5, stale, one, true, "ok"));
  assert.throws(() => decideScope(s, 5, revision(d), one, true, "ok"));
  assert.throws(() => decideScope(s, 5, revision(d), two, false, " "));
  decideScope(s, 5, revision(d), two, false, "Later");
  for (const key of ["tasks", "quotes", "account", "value"])
    assert.deepEqual(d[key], before[key]);
  start();
  const three = offer(),
    v = revision(d);
  assert.deepEqual(d.tasks, before.tasks);
  decideScope(s, 5, v, three, true, "Agreed");
  assert.throws(() => decideScope(s, 5, v, three, true, "Again"));
  assert.throws(() => decideScope(s, 5, revision(d), three, true, "Again"));
  assert.deepEqual(s.time, timers);
  assert.equal(d.amendments.length, 1);
  assert.equal(contract(d), amount + 50000);
  assert.deepEqual(d.quotes, before.quotes);
  assert.deepEqual(d.tasks.slice(0, 4), before.tasks);
  assert.deepEqual(
    d.tasks.slice(4).map((t) => t.dep),
    [3, 4],
  );
  assert.equal(portal(d).balance.paid, 18000);
  assert.doesNotMatch(
    JSON.stringify(portal(d)),
    /PRIVATE_SCOPE|privateNote|timers|started|workDay|owner/,
  );
  validate(s);
});
test("approved handoff remains intact when an amendment reopens work", () => {
  const s = seed(),
    d = s.deals[5];
  const key = publishVersion(s, 6, 0, null, handoff("Original"));
  reviewVersion(s, 6, 0, key, "approved", "Done");
  const old = overview(d)[0];
  requestScope(s, 6, revision(d), "team", "New task");
  propose(s, 6, revision(d), 0, makeOffer());
  const v = d.requests[0].versions[0];
  decideScope(s, 6, revision(d), v.key, true, "OK");
  assert.deepEqual(overview(d)[0], old);
  assert.equal(d.done, false);
  assert.ok(frozen(d, d.tasks[0]));
  assert.equal(frozen(d, d.tasks.at(-1)), false);
  validate(s);
  d.tasks.forEach((a) => (a.status = 2));
  const extra = publishVersion(s, 6, 1, null, handoff("Extra work"));
  reviewVersion(s, 6, 1, extra, "approved", "Done");
  assert.equal(d.done, true);
  validate(s);
});
import { statement } from "../scope.ts";
test("successive requests, declined price excluded, preserved ledger and dates across deliveries", () => {
  const s = seed(),
    d = s.deals[4],
    original = structuredClone(d.quotes),
    paid = structuredClone(d.account.entries),
    initial = contract(d);
  track(s, "5-0", 0, snapshot(s, "5-0"), { kind: "start" });
  const clock = structuredClone(s.time);
  const submit = (n, price, due) => {
    const token = revision(d);
    requestScope(s, 5, token, "team", "Change " + n);
    assert.throws(() => requestScope(s, 5, token, "client", "parallel"));
    assert.throws(() =>
      requestScope(s, 5, revision(d), "client", "also parallel"),
    );
    propose(s, 5, revision(d), 0, {
      ...makeOffer(),
      price,
      due,
      dep: d.tasks.length - 1,
      output: "Deliverable " + n,
    });
    return d.requests.at(-1).versions.at(-1);
  };
  const rule = (v, yes) =>
    decideScope(s, 5, revision(d), v.key, yes, "Review " + d.requests.length);
  const first = submit(1, 12000, day(10));
  rule(first, true);
  delete d.requests[0].number;
  validate(s);
  const copy = structuredClone(d.requests[0]);
  const decline = submit(2, 100000, day(20));
  assert.equal(decline.before.cost, initial + 12000);
  assert.equal(decline.before.due, day(10));
  assert.equal(statement(d).pending.cost, initial + 112000);
  rule(decline, false);
  const third = submit(3, 24000, day(13));
  assert.equal(third.before.cost, initial + 12000);
  assert.equal(third.before.due, day(10));
  assert.equal(third.before.tasks.length, 6);
  assert.equal(third.before.hours, 4.5);
  assert.throws(() => rule(decline, true));
  rule(third, true);
  assert.throws(() => rule(third, true));
  assert.deepEqual(
    statement(d).entries.map((a) => [a.number, a.amendment, a.total]),
    [
      [1, 1, initial + 12000],
      [2, undefined, initial + 12000],
      [3, 2, initial + 36000],
    ],
  );
  assert.deepEqual(d.requests[0], copy);
  assert.deepEqual(d.account.entries, paid);
  assert.equal(balance(d).remaining, initial + 36000 - 18000);
  assert.deepEqual(s.time, clock);
  assert.deepEqual(
    d.tasks.slice(4).map((a) => a.dep),
    [3, 4, 5, 6],
  );
  assert.equal(statement(d).approved.due, day(13));
  assert.doesNotMatch(
    JSON.stringify([statement(d), portal(d)]),
    /PRIVATE_SCOPE|privateNote|owner|started|workDay|timers/,
  );
  track(s, "5-0", 0, snapshot(s, "5-0"), { kind: "discard" });
  d.tasks.forEach((t) => (t.status = 2));
  for (let i = 0; i < 3; i++) {
    const id = publishVersion(s, 5, i, null, handoff("Delivery " + i));
    reviewVersion(s, 5, i, id, "approved", "OK");
  }
  const delivered = structuredClone(d.reviews);
  assert.equal(d.done, true);
  const fourth = submit(4, 6000, day(16));
  assert.equal(d.done, true);
  rule(fourth, true);
  assert.equal(d.done, false);
  assert.deepEqual(
    overview(d).map((x) => x.status),
    ["approved", "approved", "approved", "working"],
  );
  assert.deepEqual(d.reviews, delivered);
  assert.deepEqual(d.quotes, original);
  validate(structuredClone(s));
  const bad = structuredClone(s);
  bad.deals[4].requests[2].versions[0].before.cost += 100000;
  assert.throws(() => validate(bad));
  const dupe = structuredClone(s);
  dupe.deals[4].requests[2].number = 1;
  assert.throws(() => validate(dupe));
});
import { alternative, impact, initialSlots, matches } from "../impact.ts";
import { storeDraft } from "../scope.ts";
test("private draft and workload previews, competing plans, one allocation after approval", () => {
  const s = seed(),
    d = s.deals[4],
    prior = structuredClone(d.tasks),
    quote = structuredClone(d.quotes);
  const o = {
    ...makeOffer(),
    due: day(12),
    steps: [
      { title: "Design", hours: 4 },
      { title: "Review", hours: 4 },
    ],
  };
  const target = o.due;
  for (const owner of [0, 1, 2]) s.availability[owner + "@" + target] = 6;
  const at = () => revision(d);
  track(s, "5-0", 0, snapshot(s, "5-0"), { kind: "start" });
  const timer = structuredClone(s.time);
  requestScope(s, 5, at(), "team", "Help");
  const raw = impact(s, d, o, initialSlots(o));
  assert.equal(raw.ok, false);
  assert.equal(raw.conflicts.length, 1);
  const alt = alternative(s, d, o);
  assert.equal(alt.due, target);
  const draft = {
    ...o,
    plan: { slots: alt.slots, signature: impact(s, d, o, alt.slots).signature },
  };
  storeDraft(s, 5, at(), 0, undefined, draft);
  const r = d.requests[0];
  assert.throws(() => storeDraft(s, 5, at(), 0, undefined, draft));
  assert.throws(() => propose(s, 5, at(), 0, draft));
  assert.doesNotMatch(
    JSON.stringify(portal(d)),
    /PRIVATE_SCOPE|signature|Design"|slots|draft|workDay|owner/,
  );
  assert.deepEqual(d.tasks, prior);
  propose(s, 5, at(), 0, draft, r.draft.key);
  assert.equal(r.draft, undefined);
  const v1 = r.versions[0];
  assert.ok(matches(s, d, v1));
  assert.deepEqual(
    slots(s)
      .filter((a) => a.id === 5)
      .map((a) => a.key).length,
    4,
  );
  s.availability["1@" + target] = 5;
  assert.throws(() => decideScope(s, 5, at(), v1.key, true, "old"));
  assert.throws(() => propose(s, 5, at(), 0, draft));
  assert.deepEqual(d.tasks, prior);
  draft.plan.signature = impact(s, d, draft, alt.slots).signature;
  propose(s, 5, at(), 0, draft);
  assert.throws(() => decideScope(s, 5, at(), v1.key, true, "old"));
  const key = r.versions[1].key;
  decideScope(s, 5, at(), key, true, "Good");
  assert.throws(() => decideScope(s, 5, at(), key, true, "Again"));
  assert.deepEqual(
    d.tasks.slice(4).map((t) => ({ date: t.workDay, owner: t.owner })),
    alt.slots,
  );
  assert.deepEqual(
    d.tasks.slice(4).map((t) => t.dep),
    [3, 4],
  );
  assert.deepEqual(s.time, timer);
  assert.deepEqual(d.quotes, quote);
  assert.doesNotMatch(
    JSON.stringify(portal(d)),
    /signature|PRIVATE_SCOPE|owner|slots|workDay|planRevision/,
  );
  validate(s);
});
test("deadline alternative, missing estimates, dependency and a declined allocation stay outside calendar", () => {
  const s = seed(),
    d = s.deals[4],
    base = structuredClone(d.tasks),
    before = slots(s);
  const o = { ...makeOffer(), due: day(7) };
  for (const owner of [0, 1, 2]) s.availability[owner + "@" + o.due] = 0;
  const alt = alternative(s, d, o);
  assert.ok(alt.due > o.due);
  assert.equal(
    impact(s, d, o, [
      { owner: 0, date: day(6) },
      { owner: 1, date: day(7) },
    ]).invalid,
    true,
  );
  o.due = alt.due;
  const first = alt.slots[0];
  const data = structuredClone(s);
  data.studio.push({
    title: "Legacy",
    due: first.date,
    owner: first.owner,
    status: 0,
    dep: -1,
  });
  assert.equal(impact(data, data.deals[4], o, alt.slots).ok, false);
  o.plan = {
    slots: alt.slots,
    signature: impact(s, d, o, alt.slots).signature,
  };
  requestScope(s, 5, revision(d), "client", "Demo");
  propose(s, 5, revision(d), 0, o);
  decideScope(s, 5, revision(d), d.requests[0].versions[0].key, false, "No");
  assert.deepEqual(d.tasks, base);
  assert.deepEqual(slots(s), before);
  validate(s);
});
import { distribute, ordered } from "../impact.ts";
import { plannedHours, workDates, portionHours } from "../workload.ts";
test("split 3+5 preserves one task, time identity, weekly estimates, quote, review and client privacy", () => {
  const s = seed(),
    d = s.deals[4],
    quotes = structuredClone(d.quotes),
    old = structuredClone(d.tasks);
  const first = period(day(13), true)[6],
    second = day(1, Date.parse(first));
  const o = {
    ...makeOffer(),
    steps: [{ title: "Keyboard", hours: 8 }],
    due: second,
  };
  s.availability["1@" + first] = 3;
  s.availability["1@" + second] = 5;
  const one = initialSlots(o);
  const plan = distribute(s, d, o, one, 0);
  assert.deepEqual(plan.parts, [
    { date: first, hours: 3 },
    { date: second, hours: 5 },
  ]);
  const slotsForPlan = [{ owner: 1, date: second, parts: plan.parts }];
  const preview = impact(s, d, o, slotsForPlan);
  assert.ok(preview.ok);
  assert.equal(preview.rows[1].after - preview.rows[1].before, 8);
  o.plan = { slots: slotsForPlan, signature: preview.signature };
  requestScope(s, 5, revision(d), "team", "Accessibility");
  propose(s, 5, revision(d), 0, o);
  const version = d.requests[0].versions[0];
  s.availability["1@" + first] = 2.75;
  assert.ok(!matches(s, d, version));
  assert.throws(() =>
    decideScope(s, 5, revision(d), version.key, true, "stale"),
  );
  assert.equal(d.tasks.length, 4);
  s.availability["1@" + first] = 3;
  decideScope(s, 5, revision(d), version.key, true, "Approved");
  assert.throws(() =>
    decideScope(s, 5, revision(d), version.key, true, "Duplicate"),
  );
  assert.deepEqual(d.tasks.slice(0, 4), old);
  assert.deepEqual(d.quotes, quotes);
  const x = d.tasks.at(-1);
  assert.deepEqual(workDates(x), [first, second]);
  assert.equal(d.tasks.length, 5);
  assert.equal(slots(s).filter((x) => x.key === "5-4").length, 1);
  assert.equal(cell(s, { owner: 1, date: first }).used, 3);
  assert.equal(cell(s, { owner: 1, date: second }).used, 5);
  assert.equal(plannedHours(x, period(first, true)), 3);
  assert.equal(plannedHours(x, period(second, true)), 5);
  assert.equal(overview(d).at(-1).count, 1);
  assert.equal(portal(d).tasks.length, 5);
  assert.doesNotMatch(
    JSON.stringify(portal(d)),
    /PRIVATE_SCOPE|parts|signature|workDay|owner|slots|timers/,
  );
  assert.throws(() =>
    commit(s, 0, stamp(s), { kind: "estimate", key: "5-4", hours: 2 }),
  );
  assert.throws(() => updateTask(d.tasks, 3, { ...d.tasks[3], due: second }));
  assert.throws(() => updateTask(d.tasks, 4, { ...x, hours: 7 }));
  validate(structuredClone(s));
  d.tasks.slice(0, 4).forEach((a) => (a.status = 2));
  track(s, "5-4", 1, snapshot(s, "5-4"), { kind: "start" });
  assert.equal(s.time.timers.length, 1);
  track(s, "5-4", 1, snapshot(s, "5-4"), { kind: "discard" });
  updateTask(d.tasks, 4, { ...x, status: 2 });
  assert.equal(cell(s, { owner: 1, date: first }).used, 0);
  assert.equal(cell(s, { owner: 1, date: second }).used, 0);
  validate(s);
});
test("split boundaries, order, zero capacity and incomplete hours never publish", () => {
  const s = seed(),
    d = s.deals[4],
    o = { ...makeOffer(), due: day(9), steps: [{ title: "A", hours: 8 }] };
  const a = day(8),
    b = day(9);
  const slot = (x, y, date = a) => [
    {
      owner: 1,
      date: b,
      parts: [
        { date, hours: x },
        { date: b, hours: y },
      ],
    },
  ];
  s.availability["1@" + a] = 3;
  s.availability["1@" + b] = 5;
  for (const args of [
    [3.25, 5],
    [3, 4.75],
    [0, 8],
    [3.1, 4.9],
    [3, 5, b],
    [3, 5, day(6)],
    [3, 5, day(10)],
    [3, 5, ""],
  ]) {
    assert.ok(!impact(s, d, o, slot(...args)).ok);
  }
  assert.ok(ordered(o, slot(3, 5)));
  assert.ok(
    !ordered({ ...o, steps: [...o.steps, { title: "B", hours: 1 }] }, [
      ...slot(3, 5),
      { owner: 2, date: a },
    ]),
  );
  assert.ok(!impact(s, d, o, slot(4, 4)).ok);
  s.availability["1@" + a] = 0;
  assert.ok(!impact(s, d, o, slot(3, 5)).ok);
  assert.equal(portionHours({ owner: 1, due: b, hours: 3 }, b), 3);
});
test("split diagnostics distinguish missing time from a duplicate work date", () => {
  const s = seed(),
    d = s.deals[4],
    o = { ...makeOffer(), due: day(9), steps: [{ title: "A", hours: 8 }] };
  const first = day(8),
    last = day(9);
  const check = (date, h) =>
    impact(s, d, o, [
      {
        owner: 1,
        date: last,
        parts: [
          { date, hours: 3 },
          { date: last, hours: h },
        ],
      },
    ]).problems[0];
  assert.deepEqual(check(first, 4), { i: 0, reason: "total", delta: 1 });
  assert.equal(check(last, 5).reason, "duplicate");
  assert.equal(check(first, 4.1).reason, "quarter");
  assert.equal(check("", 5).reason, "date");
});

import { previewShift, suggestShift } from "../workload.ts";
function splitFixture() {
  const s = seed(),
    d = s.deals[4],
    key = "5-4";
  const [from, end] = period(day(20), true);
  const dest = day(-1, Date.parse(from));
  const o = { ...makeOffer(), steps: [{ title: "Adapt", hours: 8 }], due: end };
  const places = [
    {
      owner: 1,
      date: end,
      parts: [
        { date: from, hours: 3 },
        { date: end, hours: 5 },
      ],
    },
  ];
  for (const [dt, h] of [
    [from, 3],
    [end, 5],
    [dest, 3],
  ])
    s.availability["1@" + dt] = h;
  const view = impact(s, d, o, places);
  assert.ok(view.ok);
  o.plan = { slots: places, signature: view.signature };
  requestScope(s, 5, revision(d), "team", "Adapt");
  propose(s, 5, revision(d), 0, o);
  decideScope(
    s,
    5,
    revision(d),
    d.requests[0].versions[0].key,
    true,
    "Approved",
  );
  const cmd = { kind: "portion", key, from, date: dest, hours: 1.25 };
  const task = d.tasks[4];
  const job = () => jobs(s).find((j) => j.key === key);
  return { s, d, key, task, from, end, dest, cmd, job };
}
test("partial move crosses weeks while preserving approved documents, logged time, timer, total and portal", () => {
  const { s, d, key, from, end, dest, cmd, job } = splitFixture();
  d.tasks.slice(0, 4).forEach((a) => (a.status = 2));
  const log = (a) => track(s, key, 1, snapshot(s, key), a);
  log({ kind: "manual", date: day(), ms: 3600000, note: "PRIVATE_TIME" });
  log({ kind: "start" });
  const fixed = () =>
    JSON.stringify([
      s.time,
      portal(d),
      d.requests,
      d.amendments,
      d.quotes,
      d.delivery,
      d.tasks.slice(0, 4),
    ]);
  const original = fixed(),
    old = stamp(s);
  const undo = commit(s, 0, old, cmd);
  assert.equal(original, fixed());
  assert.equal(job().task.due, end);
  assert.equal(job().task.owner, 1);
  assert.equal(plannedHours(job().task, period(dest, true)), 1.25);
  assert.equal(plannedHours(job().task, period(from, true)), 6.75);
  assert.equal(cell(s, { owner: 1, date: from }).used, 1.75);
  assert.equal(slots(s).filter((x) => x.key === key).length, 1);
  assert.throws(() => commit(s, 0, old, cmd));
  validate(structuredClone(s));
  revert(s, 0, undo);
  assert.deepEqual(workDates(job().task), [from, end]);
  assert.equal(original, fixed());
  assert.throws(() => revert(s, 0, undo));
});
test("merge, reload and split again without changing the assignment or creating a second task", () => {
  const { s, d, cmd, from, end, job } = splitFixture();
  s.availability["1@" + end] = 8;
  commit(s, 0, stamp(s), { ...cmd, date: end, hours: 3 });
  assert.deepEqual(job().task.parts, [{ date: end, hours: 8 }]);
  validate(JSON.parse(JSON.stringify(s)));
  assert.equal(d.tasks.length, 5);
  for (const h of [0.25, 0.25, 0.25, 0.25])
    commit(s, 0, stamp(s), { ...cmd, from: end, date: from, hours: h });
  assert.equal(portionHours(job().task, from), 1);
  assert.equal(portionHours(job().task, end), 7);
  assert.equal(job().task.parts.length, 2);
  assert.throws(() =>
    commit(s, 0, stamp(s), { kind: "estimate", key: cmd.key, hours: 2 }),
  );
  validate(s);
});
test("reject full, invalid increments, changed capacity, unsafe undo, old unsplit, closed, pinned and non-manager", () => {
  const { s, task, cmd, from, end, dest, job } = splitFixture();
  const reject = (v) =>
    assert.throws(() => commit(s, 0, stamp(s), { ...cmd, ...v }));
  const original = stamp(s);
  for (const hours of [0, -1, 0.2, 3.25, Infinity, NaN]) reject({ hours });
  for (const date of ["", from, end, day(1, Date.parse(end))]) reject({ date });
  reject({ key: "5-3" });
  assert.throws(() => commit(s, 1, stamp(s), cmd));
  assert.equal(stamp(s), original);
  assert.equal(previewShift(s, job(), { ...cmd, date: end }).error, "full");
  assert.equal(suggestShift(s, job(), from, 3), dest);
  commit(s, 0, stamp(s), { kind: "capacity", owner: 1, date: dest, hours: 1 });
  assert.throws(() => commit(s, 0, original, cmd));
  reject({});
  const u = commit(s, 0, stamp(s), { ...cmd, hours: 1 });
  commit(s, 0, stamp(s), { kind: "capacity", owner: 1, date: from, hours: 2 });
  assert.throws(() => revert(s, 0, u));
  task.fixed = true;
  reject({ date: from, from: dest, hours: 1 });
  task.fixed = false;
  task.status = 2;
  reject({ date: from, from: dest, hours: 1 });
});
test("portion move honors predecessor and successor boundaries", () => {
  const { s, d, cmd, from, dest, end, job, task } = splitFixture();
  d.tasks[3].workDay = from;
  assert.equal(previewShift(s, job(), cmd).error, "dependency");
  d.tasks[3].workDay = dest;
  s.availability["1@" + from] = 8;
  commit(s, 0, stamp(s), { ...cmd, from: end, date: from, hours: 5 });
  assert.equal(task.workDay, from);
  d.tasks.push({ ...d.tasks[3], dep: 4, due: end, workDay: from });
  assert.equal(
    previewShift(s, job(), { ...cmd, date: end }).error,
    "dependency",
  );
});

import { reviewDay } from "../workload.ts";
function reliefFixture() {
  const f = splitFixture();
  const { s, d, from, end, task } = f;
  d.tasks[3].workDay = from;
  d.tasks[3].due = from;

  s.availability["1@" + end] = 14.25;
  s.availability["1@" + from] = 6;
  const next = {
    ...makeOffer(),
    steps: [{ title: "Navigation", hours: 8 }],
    due: end,
  };
  const places = [{ owner: 1, date: end, parts: structuredClone(task.parts) }];
  next.plan = {
    slots: places,
    signature: impact(s, d, next, places).signature,
  };
  requestScope(s, 5, revision(d), "team", "Keyboard");
  propose(s, 5, revision(d), 0, next);
  decideScope(s, 5, revision(d), d.requests.at(-1).versions[0].key, true, "OK");
  const change = { owner: 1, date: from, hours: 0 };
  const run = (skip = []) => reviewDay(s, change, skip);
  const batch = (skip = []) => ({
    ...change,
    skip,
    kind: "relief",
    moves: run(skip).moves,
  });
  return { ...f, change, run, batch };
}
test("day review reserves the final quarter once and reallocates after exclusion", () => {
  const { s, from, end, run, batch } = reliefFixture();
  const before = structuredClone(s);
  const r = run();
  assert.deepEqual(
    r.moves.map((x) => [x.date, x.hours]),
    [
      [end, 3],
      [end, 1.25],
    ],
  );
  assert.equal(r.rows[1].trips[0].used, 13);
  assert.equal(r.gap, 1.75);
  assert.equal(r.ok, false);
  assert.equal(r.rows[1].reason, "space");
  assert.deepEqual(s, before);
  const chosen = batch(["5-4"]);
  assert.deepEqual(
    chosen.moves.map((x) => [x.key, x.hours]),
    [["5-5", 3]],
  );
  commit(s, 0, stamp(s), chosen);
  assert.equal(cell(s, { owner: 1, date: end }).used, 13);
  assert.equal(cell(s, { owner: 1, date: from }).used, 3);
  validate(s);
});
test("batch rejects changed selection, stale tabs and roles without partial writes", () => {
  const { s, end, batch } = reliefFixture();
  const old = stamp(s),
    cmd = batch(),
    origin = structuredClone(s);
  for (const actor of [1, 2, -1])
    assert.throws(() => commit(s, actor, old, cmd));
  assert.throws(() => commit(s, 0, old, { ...cmd, skip: ["5-5"] }));
  const altered = structuredClone(cmd);
  altered.moves[1].hours = 3;
  assert.throws(() => commit(s, 0, old, altered));
  assert.deepEqual(s, origin);
  commit(s, 0, old, { kind: "capacity", owner: 1, date: end, hours: 11 });
  const next = structuredClone(s);
  assert.throws(() => commit(s, 0, old, cmd));
  assert.throws(() => commit(s, 0, stamp(s), cmd));
  assert.deepEqual(s, next);
  const undo = commit(s, 0, stamp(s), batch());
  commit(s, 0, stamp(s), { kind: "capacity", owner: 1, date: end, hours: 13 });
  assert.throws(() => revert(s, 0, undo));
});
test("zero capacity and narrow windows never hide unestimated, fixed, closed or unsplit work", () => {
  const { s, d, from, end, run, change } = reliefFixture();
  d.tasks[4].due = from;
  d.tasks[4].workDay = from;
  d.tasks[4].parts = [{ date: from, hours: 8 }];
  d.tasks[5].fixed = true;
  s.studio.push(
    { title: "Legacy", status: 0, owner: 1, due: from, dep: -1 },
    { title: "Single", status: 0, owner: 1, due: from, dep: -1, hours: 1 },
    { title: "Done", status: 2, owner: 1, due: from, dep: -1, hours: 4 },
  );
  const r = run();
  assert.equal(r.gap, 12);
  assert.equal(r.unknown, 1);
  assert.deepEqual(r.rows.map((x) => x.reason).sort(), [
    "pinned",
    "single",
    "unknown",
    "window",
  ]);
  assert.equal(reviewDay(s, { ...change, hours: 12 }).ok, false);
  d.tasks[5].fixed = false;
  s.studio.push({ title: "Unknown", status: 0, owner: 1, due: end, dep: -1 });
  assert.equal(run().rows.find((x) => x.key === "5-5").reason, "unrated");
  assert.equal(run().moves.length, 0);
  for (const hours of [-1, 0.1, 25, NaN, "0"])
    assert.throws(() => reviewDay(s, { ...change, hours }));
});
test("one atomic undo restores availability and portions, leaves time, contracts and deadlines intact", () => {
  const { s, d, key, from, end, run, batch } = reliefFixture();
  d.tasks.slice(0, 4).forEach((x) => (x.status = 2));
  const log = (a) => track(s, key, 1, snapshot(s, key), a);
  log({ kind: "manual", date: day(), ms: 3600000, note: "PRIVATE_TIME" });
  log({ kind: "start" });
  s.availability["1@" + end] = 16;
  const fixed = () =>
    JSON.stringify([
      d.requests,
      d.amendments,
      d.quotes,
      d.delivery,
      portal(d),
      s.time,
      d.tasks.map((x) => [x.due, x.owner, x.hours]),
    ]);
  const old = fixed(),
    tasks = structuredClone(d.tasks),
    availability = structuredClone(s.availability);
  assert.ok(run().ok);
  const revision = s.planRevision ?? 0;
  const undo = commit(s, 0, stamp(s), batch());
  assert.equal(s.planRevision, revision + 1);
  assert.equal(s.availability["1@" + from], 0);
  assert.equal(cell(s, { owner: 1, date: end }).used, 16);
  assert.equal(old, fixed());
  validate(structuredClone(s));
  revert(s, 0, undo);
  assert.deepEqual(d.tasks, tasks);
  assert.deepEqual(s.availability, availability);
  assert.equal(old, fixed());
  assert.throws(() => revert(s, 0, undo));
});

import { timeReview, nextDifference } from "../time.ts";
const reconcile = (report) => {
  assert.equal(report.days.length, 7);
  for (const field of ["total", "estimate"]) {
    assert.equal(
      report.days.reduce((n, d) => n + d[field], 0),
      report[field],
    );
  }
  const ids = report.days.flatMap((d) =>
    d.rows.flatMap((r) => r.work.map((e) => e.id)),
  );
  assert.equal(ids.length, new Set(ids).size);
};
test("daily differences reveal a balanced week, skip empty days, and exclude a paused timer", () => {
  const s = seed(),
    key = "5-0";
  const [sun, mon, tue] = period(day(-18), true);
  const task = s.deals[4].tasks[0];
  task.workDay = mon;
  task.due = mon;
  const log = (a) => track(s, key, 0, snapshot(s, key), a);
  log({ kind: "manual", ms: 10800000, date: tue, note: "PRIVATE" });
  log({ kind: "start" });
  track(s, key, 0, snapshot(s, key), { kind: "pause" }, Date.now() + 40000);
  const r = timeReview(s, sun, 0, 0);
  reconcile(r);
  assert.equal(r.total, r.estimate);
  assert.equal(r.total, 10800000);
  assert.equal(r.days[1].rows[0].actual, 0);
  assert.equal(r.days[2].rows[0].planned, false);
  assert.equal(nextDifference(r.days, ""), mon);
  assert.equal(nextDifference(r.days, mon), tue);
  assert.equal(nextDifference(r.days, tue), mon);
  assert.equal(timeReview(s, day(), 0).total, 0);
});
test("current task owner and original author have independent daily rows even on the same date", () => {
  const s = seed(),
    key = "5-0",
    d = s.deals[4],
    task = d.tasks[0];
  const date = day(-8);
  task.workDay = date;
  track(s, key, 0, snapshot(s, key), {
    kind: "manual",
    date,
    ms: 1800000,
    note: "PRIVATE A",
  });
  task.owner = 1;
  track(s, key, 1, snapshot(s, key), {
    kind: "manual",
    date,
    ms: 1200000,
    note: "PRIVATE B",
  });
  const all = timeReview(s, date, 0);
  const rows = all.days
    .find((d) => d.date === date)
    .rows.filter((x) => x.j.key === key);
  assert.deepEqual(
    rows.map((r) => [r.owner, r.actual, r.estimate]),
    [
      [0, 1800000, undefined],
      [1, 1200000, 10800000],
    ],
  );
  const own = timeReview(s, date, 1, 0),
    old = timeReview(s, date, 0, 0);
  assert.equal(own.total, 1200000);
  assert.equal(old.total, 1800000);
  assert.equal(old.total + own.total, all.total);
  assert.equal(old.estimate + own.estimate, all.estimate);
  assert.equal(own.rows[0].work[0].note, "PRIVATE B");
  for (const r of [all, own, old]) reconcile(r);
  assert.doesNotMatch(JSON.stringify(portal(d)), /PRIVATE|timers|logged/);
});
test("split estimates across two weeks and a log on only one portion reconcile exactly", () => {
  const { s, cmd, key, from, dest, d } = splitFixture();
  commit(s, 0, stamp(s), cmd);
  d.tasks.slice(0, 4).forEach((x) => (x.status = 2));
  track(
    s,
    key,
    1,
    snapshot(s, key),
    { kind: "manual", date: from, ms: 4500000, note: "SPLIT" },
    Date.parse(from) + 43200000,
  );
  const a = timeReview(s, dest, 0, 1),
    b = timeReview(s, from, 0, 1);
  for (const r of [a, b]) reconcile(r);
  const focus = (r) => r.rows.filter((x) => x.j.key === key);
  assert.equal(focus(a).length, 1);
  assert.equal(focus(b).length, 1);
  assert.equal(focus(a)[0].estimate, 1.25 * 3600000);
  assert.equal(focus(b)[0].estimate, 6.75 * 3600000);
  assert.equal(focus(a)[0].actual, 0);
  assert.equal(focus(b)[0].actual, 4500000);
  assert.equal(
    b.days[0].rows.find((x) => x.j.key === key).estimate,
    1.75 * 3600000,
  );
});
test("unknown plan, archived saved history and missing old ledger stay distinct", () => {
  const s = seed(),
    d = s.deals[4],
    key = "5-0",
    date = day(-2);
  delete s.time;
  let r = timeReview(s, date, 0);
  assert.ok(r.days.find((x) => x.date === date).unknown);
  assert.equal(r.total, 0);
  track(s, key, 0, snapshot(s, key), {
    kind: "manual",
    date,
    ms: 30000,
    note: "Archived",
  });
  d.archived = true;
  r = timeReview(s, date, 0);
  reconcile(r);
  const archived = r.rows.find((x) => x.j.key === key);
  assert.equal(archived.j.closed, true);
  assert.equal(archived.actual, 30000);
  assert.equal(archived.planned, false);
});

import { quoteComparison } from "../quoteDiff.ts";
const line14 = (title, qty = 100, price = 100) => ({ title, qty, price });
const legacy14 = (a, b, off = 10) =>
  quoteComparison(
    {
      quotes: [
        { ...fresh(), lines: a, state: "changes" },
        { ...fresh(), v: 2, lines: b, state: "sent", off },
      ],
    },
    2,
  );
test("legacy duplicate item matching consumes each occurrence once, never infers rename from position", () => {
  const a = line14("Audit"),
    b = line14("Audit", 200),
    c = line14("Review");
  assert.equal(legacy14([a, b, c, a], [c, b, a, a]).lines.length, 0);
  const changed = legacy14([a, a, b, c], [c, a, { ...b, price: 155 }, a]);
  assert.equal(changed.lines.length, 1);
  assert.equal(changed.lines[0].before.qty, 200);
  assert.equal(changed.lines[0].delta, 110);
  const rename = legacy14([a, b, c], [line14("Renamed"), b, a]);
  assert.equal(rename.lines.length, 2);
  assert.equal(rename.lines[0].before.title, "Review");
  assert.ok(!rename.lines[0].after && !rename.lines[1].before);
  const ambiguous = legacy14(
    [a, b],
    [line14("Audit", 150), line14("Audit", 350)],
  );
  assert.equal(ambiguous.lines.length, 4);
  assert.equal(
    ambiguous.lines.reduce((n, x) => n + x.delta, 0),
    ambiguous.items,
  );
  assert.equal(ambiguous.items, 200);
  assert.equal(ambiguous.net, 180);
});
test("stable identity survives renames and duplicate reorder, public comparison excludes drafts and stale approvals", () => {
  const s = seed(),
    d = s.deals[0];
  const same = line14("Same");
  save(s, d, { ...fresh(), lines: [same, same] }, true);
  const old = d.quotes[0];
  assert.notEqual(old.lines[0].lineId, old.lines[1].lineId);
  assert.equal(quoteComparison(d, 1), undefined);
  decide(s, d, 1, "PRIVATE_PREVIOUS_COMMENT");
  const snapshot = structuredClone(old);
  const q = {
    ...old,
    v: 2,
    lines: [{ ...old.lines[1], title: "Renamed", price: 301 }, old.lines[0]],
    terms: "New terms",
    note: "Only client",
    until: day(17),
  };
  save(s, d, q, false);
  assert.equal(portal(d), null);
  assert.equal(quoteComparison(d, 2, true), undefined);
  assert.equal(quoteComparison(d, 2).lines.length, 1);
  save(s, d, d.quotes.at(-1), true);
  const diff = portal(d).comparison;
  assert.deepEqual(diff.fields, ["until", "terms", "note"]);
  assert.equal(diff.lines[0].after.title, "Renamed");
  assert.equal(diff.lines[0].before.title, "Same");
  assert.doesNotMatch(
    JSON.stringify(portal(d)),
    /lineId|PRIVATE_PREVIOUS_COMMENT/,
  );
  assert.deepEqual(snapshot, d.quotes[0]);
  assert.throws(() => decide(s, d, 1));
  decide(s, d, 2);
  const frozen = structuredClone(d);
  assert.throws(() => decide(s, d, 2));
  assert.deepEqual(d, frozen);
  assert.equal(d.tasks.length, 4);
  assert.equal(portal(d).comparison, undefined);
  validate(s);
});
test("reconcile subtotal, fractional discount and final rounding in hundredths of a halala", () => {
  const d = legacy14(
    fresh().lines,
    [
      line14("Interface design", 125, 24999),
      line14("Usability review", 100, 28505),
    ],
    7,
  );
  assert.deepEqual(
    [d.net, d.items, d.discount100, d.rounding100],
    [1571, -246, 181722, -22],
  );
  for (const off of [0, 1, 7, 10, 50, 99, 100])
    for (const qty of [1, 25, 50, 101, 100000]) {
      const r = legacy14(
        [line14("A", 50, 1)],
        [line14("A", qty, 99999), line14("B", 50, 1)],
        off,
      );
      assert.equal(
        r.lines.reduce((n, x) => n + x.delta, 0),
        r.items,
      );
      assert.equal(r.net * 100, r.items * 100 + r.discount100 + r.rounding100);
      assert.equal(
        r.after.amount,
        total({
          ...fresh(),
          lines: [line14("A", qty, 99999), line14("B", 50, 1)],
          off,
        }),
      );
    }
});
test("package comparison is deal-local, shows only public outputs and uses nearest earlier sent version", () => {
  const s = seed(),
    d = s.deals[0];
  const a = insert(fresh(), "kit", 0);
  a.lines[0].scope.steps = ["PRIVATE_STEP"];
  a.lines[0].scope.hidden = "PRIVATE_FIELD";
  save(s, d, a, true);
  save(s, d, { ...a, v: 2 }, true);
  assert.equal(portal(d).comparison, undefined);
  decide(s, d, 2, "Please change");
  const b = insert({ ...fresh(), v: 3 }, "kit", 1);
  b.lines[0].scope.steps = ["PRIVATE_NEW_STEP"];
  b.lines[0].internal = "PRIVATE_LINE";
  b.privateMemo = "PRIVATE_NOTE";
  s.deals[2].quotes[0].note = "PRIVATE_OTHER";
  save(s, d, b, true);
  const view = portal(d),
    r = view.comparison;
  assert.equal(r.before.v, 2);
  assert.ok(r.fields.includes("bundle") && r.fields.includes("outputs"));
  assert.ok(r.lines.some((x) => !x.before) && r.lines.some((x) => !x.after));
  assert.equal(quoteComparison(d, 2).before.v, 1);
  assert.equal(quoteComparison(d, 2, true), undefined);
  assert.doesNotMatch(JSON.stringify(view), /PRIVATE|lineId/);
  assert.equal(view.q.lines[0].scope.steps.length, 0);
  assert.equal(quoteComparison({ ...d, stage: 4 }, 3, true), undefined);
  validate(s);
});

import { aging, agingBand, bands, parseBand } from "../aging.ts";
import { agingFixture } from "./aging-fixture.mjs";
test("aging boundaries are based on Riyadh dates, due today is not overdue", () => {
  const s = seed(),
    d = s.deals[4];
  for (const [days, key] of [
    [null, "unset"],
    [-1, "future"],
    [0, "today"],
    [1, "recent"],
    [7, "recent"],
    [8, "mid"],
    [30, "mid"],
    [31, "old"],
    [500, "old"],
  ]) {
    assert.equal(agingBand(days), key);
    const item = structuredClone(d);
    if (days === null) delete item.account;
    else item.account.due = day(-days);
    const r = aging([item], key);
    assert.equal(r.selection.count, 1);
    assert.equal(r.selection.amount, balance(item).remaining);
    assert.equal(r.late.count, Number(days > 0));
  }
  d.account.due = "2026-12-31";
  for (const [at, key] of [
    ["2026-12-31T20:59:59Z", "today"],
    ["2026-12-31T21:00:00Z", "recent"],
  ]) {
    assert.equal(aging([d], key, day(0, Date.parse(at))).selection.count, 1);
  }
  assert.equal(parseBand("invalid"), "late");
});
test("aging matches original remaining halalas without archived or closed balances, each contract once", () => {
  const s = agingFixture(),
    before = structuredClone(s);
  const current = s.deals.filter((d) => d.stage === 3 && !d.archived);
  const amount = current.reduce((a, d) => a + balance(d).remaining, 0);
  const review = (k) => aging(s.deals, k, "2026-12-13");
  const r = review("all");
  assert.equal(r.all.amount, amount);
  assert.deepEqual(r.all, { count: 11, clients: 4, amount: 2037014 });
  assert.deepEqual(r.late, { count: 8, clients: 4, amount: 1512614 });
  assert.equal(
    r.segments.reduce((a, x) => a + x.amount, 0),
    amount,
  );
  const ids = [];
  for (const k of bands) {
    const x = review(k);
    assert.equal(
      x.selection.amount,
      x.customers.reduce((a, g) => a + g.amount, 0),
    );
    for (const g of x.customers) for (const item of g.items) ids.push(item.id);
  }
  assert.equal(ids.length, new Set(ids).size);
  assert.equal(ids.length, 11);
  assert.ok(!ids.includes(6) && !ids.includes(19));
  assert.deepEqual(
    review("old").customers.map((x) => x.amount),
    [575075, 365000],
  );
  assert.equal(r.customers[0].items.at(-1).days, 1);
  assert.deepEqual(before, s);
});
test("aging follows posted, reversed, moved and settled contracts without reusing a payment", () => {
  const s = seed(),
    d = s.deals[4];
  const apply = (a) => accountAction(s, 5, d.account.revision, a);
  apply({ kind: "post", amount: 35999, ref: "SMALL" });
  assert.equal(aging(s.deals).late.amount, 1);
  apply({ kind: "void", ref: "SMALL", reason: "Private reversal" });
  assert.equal(aging(s.deals).late.amount, 36000);
  apply({ kind: "due", date: day() });
  assert.equal(aging(s.deals).late.count, 0);
  assert.equal(aging(s.deals, "today").all.amount, 36000);
  apply({ kind: "post", amount: 36000, ref: "FINAL" });
  const r = aging(s.deals);
  assert.equal(r.all.amount, 0);
  assert.equal(r.customers.length, 0);
  assert.ok(r.segments.every((x) => !x.count));
  assert.equal(aging([]).selection.amount, 0);
  validate(s);
});
test("only an accepted amendment adds to the client's aging, previous entries are preserved", () => {
  const s = seed(),
    d = s.deals[4],
    payments = structuredClone(d.account.entries);
  const flow = (ok) => {
    requestScope(s, 5, revision(d), "client", "Amend");
    propose(s, 5, revision(d), 0, { ...makeOffer(), price: 10001 });
    assert.equal(aging(s.deals).late.amount, 36000);
    const key = d.requests.at(-1).versions.at(-1).key;
    decideScope(s, 5, revision(d), key, ok, "Decision");
  };
  flow(false);
  assert.equal(aging(s.deals).all.amount, 36000);
  flow(true);
  const r = aging(s.deals);
  assert.equal(r.late.amount, 46001);
  assert.equal(r.all.count, 1);
  assert.equal(r.customers[0].items[0].amount, balance(d).remaining);
  assert.deepEqual(d.account.entries, payments);
  assert.doesNotMatch(
    JSON.stringify(portal(d)),
    /aging|SAMPLE-5|PRIVATE_SCOPE/,
  );
  validate(s);
});

for (const [date, used] of [
  [13, 8],
  [15, 11],
]) {
  test(
    "Sunday studio load, capacity and persisted undo on December " + date,
    (t) => {
      t.mock.method(Date, "now", () => Date.UTC(2026, 11, date, 9));
      const s = seed(),
        p = { owner: 0, date: "2026-12-13" };
      const c = cell(s, p);
      assert.equal(c.used, used);
      assert.equal(c.unknown, 0);
      assert.equal(
        c.items.some((j) => j.key === "5-0"),
        date === 15,
      );
      const projection = portal(s.deals[4]);
      s.notes[s.deals[4].client].push("PRIVATE_CONTACT_16");
      const set = (hours) =>
        commit(s, 0, stamp(s), { kind: "capacity", ...p, hours });
      const initial = set(9.25);
      const undo = set(0);
      assert.equal(cell(s, p).capacity, 0);
      assert.throws(() => revert(s, 0, initial));
      revert(s, 0, undo);
      const stored = validate(JSON.parse(JSON.stringify(s)));
      assert.equal(cell(stored, p).capacity, 9.25);
      assert.equal(cell(stored, p).free, 9.25 - used);
      assert.throws(() => revert(stored, 0, undo));
      assert.deepEqual(portal(s.deals[4]), projection);
    },
  );
}

import { annotate, protectReviews } from "../reviews.ts";
test("delivery follow-up is local and stale edits and decisions fail", () => {
  const s = seed(),
    d = s.deals[5];
  const k = publishVersion(s, d.id, 0, null, {
    content: "draft",
    changes: "",
    privateNote: "INTERNAL",
  });
  const pending = structuredClone(s);
  annotate(d, k, "", "PRIVATE");
  assert.throws(() => annotate(d, k, "", "OUTDATED"));
  assert(!JSON.stringify(portal(d)).includes("PRIVATE"));
  reviewVersion(s, d.id, 0, k, "approved", "ok");
  protectReviews(pending, s);
  assert.throws(() => protectReviews(s, pending));
  const rewritten = structuredClone(s);
  rewritten.deals[5].reviews[0].decision.comment = "edit";
  assert.throws(() => protectReviews(s, rewritten));
});

import { classifyFeedback } from "../scope.ts";
test("included / cancelled change preserves partial & settled accounts, tasks and locks", () => {
  for (const index of [4, 5]) {
    const s = seed(),
      d = s.deals[index];
    d.tasks.forEach((t) => (t.status = 2));
    const history = structuredClone([d.account, d.tasks]);
    const k = publishVersion(s, d.id, 0, null, {
      content: "v1",
      changes: "",
      privateNote: "",
    });
    reviewVersion(s, d.id, 0, k, "changes", "new feedback");
    const run = (x) => classifyFeedback(s, d.id, revision(d), 0, k, x);
    run("included");
    run("undo");
    run({ price: 1200, due: day(90), description: "sample" });
    validate(s);
    assert.throws(() => run({ cancel: "stale" }));
    run({ cancel: d.requests[0].draft.key });
    validate(s);
    assert.deepEqual([d.account, d.tasks], history);
    assert.equal(balance(d).remaining, index === 4 ? 36000 : 0);
  }
});

test("read-only legacy approval cannot acquire annotations or lose its reply", () => {
  const source = seed(), old = source.deals[5];
  Object.assign(old,{delivery:"Old handoff",response:"Old feedback",done:true});
  const saved=structuredClone(source);
  assert.throws(()=>annotate(old,overview(old)[0].versions[0].key,"","private"));
  assert.deepEqual(source,saved);
  for(const partial of [{done:false},{response:"edited"},{delivery:"edited"}]){
    const next=structuredClone(saved);
    Object.assign(next.deals[5],partial);
    assert.throws(()=>protectReviews(saved,next));
  }
  old.done=false;
  const pending=structuredClone(source);
  reviewVersion(source,6,0,overview(old)[0].versions[0].key,"approved","valid approval");
  protectReviews(pending,validate(source));
});
