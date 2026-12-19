import test from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./fixture.mjs";
import { tables } from "../server/config.ts";
import { project } from "../server/domain.ts";
import { accountAction, day, portal } from "../domain.ts";
import { requestScope, revision, propose, decideScope } from "../scope.ts";
import { captureDemo } from "../workspace.ts";
const invoice = (s, previous = null) =>
  project(s, previous).tables.invoices.find((x) => x.id === 5);
test("all tables have real rows, restore is stable and preserves source", () => {
  const s = fixture(),
    prior = structuredClone(s),
    out = project(s, null);
  for (const k of tables) assert.ok(out.tables[k].length, k);
  assert.equal(out.tables.projects.length, 2);
  assert.equal(out.tables.tasks.length, s.studio.length + 8);
  assert.equal(out.tables.clients[0].outstanding, 36000);
  assert.deepEqual(s, prior);
  assert.deepEqual(
    project(JSON.parse(JSON.stringify(out.state)), out.state),
    out,
  );
});
test("partial, reversal and re-aging", () => {
  const s = fixture(),
    initial = structuredClone(s);
  accountAction(s, 5, 1, { kind: "post", amount: 35999, ref: "DEMO-2" });
  assert.equal(invoice(s, initial).remaining, 1);
  const partial = structuredClone(s);
  accountAction(s, 5, 2, { kind: "void", ref: "DEMO-2", reason: "PRIVATE" });
  const after = captureDemo(s);
  assert.equal(invoice(after, partial).remaining, 36000);
  for (const [age, band] of [
    [-1, "future"],
    [0, "today"],
    [7, "recent"],
    [8, "mid"],
    [30, "mid"],
    [31, "old"],
  ]) {
    accountAction(after, 5, after.deals[4].account.revision, {
      kind: "due",
      date: day(-age),
    });
    assert.equal(invoice(after).band, band);
  }
  assert.throws(() => project(partial, after));
});
test("strict shapes, limits, ledger, accepted quote and project history", () => {
  const s = fixture();
  for (const mutate of [
    (d) => (d.account.total = 1),
    (d) => d.account.entries[0].amount++,
    (d) => (d.account.entries[0].amount = 54001),
    (d) => d.account.entries.push(d.account.entries[0]),
    (d) => (d.account.due = "2026-02-30"),
    (d) => d.value++,
    (d) => (d.quotes[0].terms = "silently changed"),
    (d) => (d.tasks = []),
    (d) => (d.done = true),
    (d) => (d.account.entries = []),
    (d) => (d.client = 1),
    (d) => (d.tasks[0].dep = 0),
    (d, x) => x.deals.splice(4, 1),
    (d, x) => (x.deals[0].tasks = d.tasks),
    (d, x) => (x.events = Array(2501).fill(x.events[0])),
    (d, x) => (x.extra = "x".repeat(524288)),
  ]) {
    const x = structuredClone(s);
    mutate(x.deals[4], x);
    assert.throws(() => project(x, s), String(mutate));
  }
});
test("approved change updates contract once, private data does not leave the demo", () => {
  const s = fixture(),
    d = s.deals[4],
    prior = structuredClone(s);
  s.notes[0].push("PRIVATE");
  d.messages.push("PRIVATE");
  requestScope(s, 5, revision(d), "client", "Guide");
  propose(s, 5, revision(d), 0, {
    output: "Guide",
    steps: [{ title: "Guide", hours: 2 }],
    price: 10001,
    due: day(10),
    owner: 1,
    dep: 3,
    privateNote: "PRIVATE",
  });
  const key = d.requests[0].versions[0].key;
  assert.equal(invoice(captureDemo(s), prior).remaining, 36000);
  decideScope(s, 5, revision(d), key, true, "OK");
  assert.doesNotMatch(JSON.stringify(portal(d)), /PRIVATE/);
  const safe = captureDemo(s);
  assert.doesNotMatch(JSON.stringify(safe), /PRIVATE/);
  assert.equal(invoice(safe, prior).remaining, 46001);
  assert.equal(invoice(safe, safe).amount, 64001);
  assert.throws(() => project(s, null));
  for (const name of [
    "person@example.test",
    "+966 55 123 4567",
    "data:image/png;base64,AA",
  ]) {
    d.name = name;
    assert.throws(() => captureDemo(s));
  }
});

import { save, fresh, decide } from "../domain.ts";
import { insert } from "../catalog.ts";
test("new scoped sale cannot drop a phase or forge a contract", () => {
  const s = fixture(),
    d = s.deals[0],
    prior = structuredClone(s);
  save(s, d, insert(fresh(), "kit", 0), true);
  decide(s, d, 1);
  assert.equal(project(s, prior).tables.projects.length, 3);
  const snapshot = structuredClone(s);
  d.tasks.pop();
  assert.throws(() => project(s, prior));
  snapshot.deals[0].quotes[0].lines[0].price++;
  assert.throws(() => project(snapshot, prior));
});

import {
  publishVersion,
  reviewVersion,
  handoff,
  annotate,
} from "../reviews.ts";
import { readWorkspace } from "../workspace.ts";
test("restore and server preserve public history and exclude local follow-up", () => {
  const data = fixture(),
    d = data.deals[5];
  const k = publishVersion(data, 6, 0, null, {
    content: "v1",
    privateNote: "SECRET",
    changes: "",
  });
  annotate(d, k, "", "SECRET");
  const pending = captureDemo(data);
  assert(!JSON.stringify(pending).includes("SECRET"));
  reviewVersion(data, 6, 0, k, "changes", "please edit");
  const k2 = publishVersion(data, 6, 0, k, {
    content: "v2",
    changes: "new",
    privateNote: "SECRET",
  });
  assert.throws(() => reviewVersion(data, 6, 0, k, "approved", "old"));
  reviewVersion(data, 6, 0, k2, "approved", "ok");
  assert.equal(handoff(d, k, 1), null);
  assert.equal(handoff(d, k2, 9), null);
  const doc = handoff(d, k2, 1);
  assert(
    doc && !/SECRET|SAMPLE|privateNote|followUp/.test(JSON.stringify(doc)),
  );
  const approved = captureDemo(data);
  project(approved, pending);
  requestScope(data, 6, revision(d), "team", "Additional stage");
  assert.deepEqual(handoff(d, k2, 1), doc);
  for (const mutate of [
    (r) => (r[1].decision.comment = "other"),
    (r) => r[1].decision.at++,
    (r) => (r[1].content = "changed"),
    (r) => (r[0].key = "replaced"),
  ]) {
    const altered = structuredClone(approved);
    mutate(altered.deals[5].reviews);
    assert.throws(() => readWorkspace(altered, approved));
    assert.throws(() => project(altered, approved));
  }
  assert.throws(() => project(pending, approved));
});

import {classifyFeedback} from "../scope.ts";
test("legacy approvals are immutable in restores and guest snapshots",()=>{
  const s=fixture();
  Object.assign(s.deals[5],{delivery:"Old handoff",response:"Old feedback",done:true});
  const prior=project(captureDemo(s),null).state;
  for(const patch of [{done:false},{response:"new"},{done:false,response:"new"}]){
    const edited=structuredClone(prior);
    Object.assign(edited.deals[5],patch);
    assert.throws(()=>project(edited,prior));
    assert.throws(()=>readWorkspace(edited,prior));
  }
});
test("a later amendment reopens work, not a V2 approval",()=>{
  const s=fixture(),d=s.deals[5];
  const v1=publishVersion(s,6,0,null,{content:"First",changes:"",privateNote:""});
  reviewVersion(s,6,0,v1,"changes","edit");
  classifyFeedback(s,6,revision(d),0,v1,"included");
  const v2=publishVersion(s,6,0,v1,{content:"Second",changes:"Edited",privateNote:""});
  reviewVersion(s,6,0,v2,"approved","yes");
  const doc=handoff(d,v2,1);
  const saved=project(captureDemo(s),null).state;
  requestScope(s,6,revision(d),"team","Extra");
  propose(s,6,revision(d),0,{output:"Extra",steps:[{title:"Extra",hours:1}],price:10000,due:day(90),owner:1,dep:3,privateNote:""});
  decideScope(s,6,revision(d),d.requests[0].versions[0].key,true,"OK");
  const next=project(captureDemo(s),saved).state.deals[5];
  assert.equal(next.done,false);
  assert.equal(next.value,64000);
  assert.equal(next.reviews[0].classification,"included");
  assert.deepEqual(handoff(next,v2,1),doc);
});
