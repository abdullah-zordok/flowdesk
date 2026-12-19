import test from "node:test";
import assert from "node:assert/strict";
import { seed, day, planningStart, portal } from "../domain.ts";
import {
  weekSummaries,
  status,
  readApproval,
  decideWeek,
  reviewDate,
} from "../weekApproval.ts";
import { track, snapshot, timeReview } from "../time.ts";
import { captureDemo } from "../workspace.ts";

const start = planningStart(),
  at = Date.parse(start + "T12:00Z");
const week = (s) => weekSummaries(s, start, 0)[0];
function log(s, date = start) {
  track(
    s,
    "0-0",
    0,
    snapshot(s, "0-0"),
    { kind: "manual", date, ms: 5400000, note: "PRIVATE" },
    at + 86400000,
  );
}
test("manager can sign saved entries, reopen and sign again without changing workspace, contracts or backup", () => {
  const s = seed();
  assert.throws(() => decideWeek(s, 0, week(s), null, null, "approve"));
  log(s);
  const before = structuredClone(s),
    backup = captureDemo(s),
    row = week(s);
  const saved = decideWeek(s, 0, row, null, null, "approve");
  assert.deepEqual(readApproval(JSON.stringify(saved)), saved);
  assert.equal(status(row, saved), "approved");
  assert.throws(() => decideWeek(s, 1, row, null, null, "approve"));
  assert.throws(() => decideWeek(s, 0, row, saved, saved, "approve"));
  assert.throws(() => decideWeek(s, 0, row, null, saved, "approve"));
  const opened = decideWeek(s, 0, row, saved, saved, "reopen");
  assert.equal(status(row, opened), "reopened");
  assert.throws(() => decideWeek(s, 0, row, saved, opened, "reopen"));
  assert.equal(
    status(row, decideWeek(s, 0, row, opened, opened, "approve")),
    "approved",
  );
  assert.deepEqual(s, before);
  assert.deepEqual(captureDemo(s), backup);
  assert.ok(!JSON.stringify([portal(s.deals[5]), backup]).includes(saved.id));
  assert.doesNotMatch(
    JSON.stringify([portal(s.deals[5]), backup, saved]),
    /PRIVATE/,
  );
});
test("running and paused timers stay out until saved exactly once", () => {
  const s = seed();
  log(s);
  const approved = decideWeek(s, 0, week(s), null, null, "approve");
  for (const [kind, elapsed] of [
    ["start", 0],
    ["pause", 300000],
    ["finish", 310000],
  ]) {
    track(s, "0-0", 0, snapshot(s, "0-0"), { kind }, at + elapsed);
    const row = week(s);
    assert.equal(!!row.timer, kind !== "finish");
    assert.equal(row.logged, kind === "finish" ? 5700000 : 5400000);
    assert.equal(
      status(row, approved),
      kind === "finish" ? "changed" : "approved",
    );
  }
});
test("changed dates with equal totals invalidate approval, other weeks and private notes do not", () => {
  const s = seed();
  log(s);
  const row = week(s),
    saved = decideWeek(s, 0, row, null, null, "approve");
  log(s, day(-7, at));
  s.time.entries[0].note = "new note";
  assert.equal(status(week(s), saved), "approved");
  s.time.entries[0].date = day(1, at);
  assert.equal(row.logged, week(s).logged);
  assert.equal(status(week(s), saved), "changed");
  assert.throws(() => decideWeek(s, 0, row, null, null, "approve"));
  s.time.entries[0].date = start;
  s.studio[0].hours = 5;
  assert.equal(status(week(s), saved), "changed");
});
test("split plan follows new owner across weeks, historical time stays with original owner", () => {
  const s = seed();
  log(s);
  const next = day(7, at);
  Object.assign(s.studio[0], {
    owner: 1,
    hours: 8,
    workDay: next,
    due: next,
    parts: [
      { date: start, hours: 3 },
      { date: next, hours: 5 },
    ],
  });
  for (const [date, hours] of [
    [start, 3],
    [next, 5],
  ]) {
    const team = weekSummaries(s, date, 0),
      report = timeReview(s, date, 0);
    assert.equal(
      team.reduce((n, r) => n + r.logged, 0),
      report.total,
    );
    assert.equal(
      team.reduce((n, r) => n + r.planned, 0),
      report.estimate,
    );
    const staff = weekSummaries(s, date, 1);
    assert.equal(staff.length, 1);
    assert.equal(staff[0].logged, 0);
    assert.equal(
      staff[0].rows.find((r) => r.j.key === "0-0").estimate,
      3600000 * hours,
    );
  }
  assert.equal(week(s).logged, 5400000);
  assert.equal(week(s).rows.find((r) => r.j.key === "0-0").planned, false);
});
test("empty, unestimated and invalid dates or storage stay distinct", () => {
  const s = seed();
  delete s.studio[0].hours;
  assert.ok(week(s).unknown > 0);
  assert.equal(status(weekSummaries(s, day(700, at), 0)[0], null), "empty");
  assert.equal(reviewDate("2026-02-31"), day());
  assert.equal(reviewDate("2024-02-29"), "2024-02-29");
  assert.throws(() => readApproval("{}"));
  assert.throws(() => readApproval("{"));
  assert.equal(readApproval(null), null);
});
