import {
  type Deal,
  type Data,
  day,
  latest,
  parseMoney,
  people,
  balance,
} from "./domain.ts";
import React, { useState as state } from "react";
import {
  publicRequests,
  revision,
  basis,
  requestScope,
  storeDraft,
  propose,
  decideScope,
  increase,
  type Offer,
  statement,
  classifyFeedback,
} from "./scope.ts";
import {
  actor,
  find,
  s,
  change,
  go,
  feedbackUrl,
  t,
  Back,
  l,
  stamp,
  scopeLabel,
  en,
  money,
  type ChangeRecord,
  hr,
  date,
  Options,
  Avatar,
  Empty,
} from "./ui.tsx";
import {
  matches,
  initialSlots,
  impact,
  alternative,
  distribute,
  splitWindow,
} from "./impact.ts";
import {
  ExternalLink,
  Plus,
  GitCompareArrows,
  ChevronDown,
  LockKeyhole,
  CheckCircle2,
  X,
  Check,
  PenLine,
  UsersRound,
  Trash2,
  CalendarClock,
  Undo2,
  ChevronRight,
  ChevronLeft,
  History,
  CalendarDays,
  CircleAlert,
} from "lucide-react";
import { plus, period } from "./schedule.ts";
import { type Place, workDates, when } from "./workload.ts";

export function ScopePage({ d: live, guest }: { d: Deal; guest: boolean }) {
  const [d, refreshData] = state(live);
  const list = publicRequests(d),
    latestRequest = list.at(-1);
  const requested = list.findIndex(
    (r) => r.key === new URLSearchParams(location.search).get("scope"),
  );
  const [index, choose] = state(requested >= 0 ? requested : list.length - 1),
    [edition, select] = state(-1);
  const r = list[index],
    v = r?.versions[edition < 0 ? r.versions.length - 1 : edition];
  const [add, newRequest] = state(!latestRequest),
    [editing, revise] = state(false),
    [description, describe] = state(""),
    [comment, write] = state(""),
    [busy, wait] = state(false),
    [failed, fail] = state(false);
  const token = revision(d),
    stale =
      token !== revision(live) ||
      (!guest &&
        !actor &&
        d.requests?.at(-1)?.draft?.key !== live.requests?.at(-1)?.draft?.key);
  const root = (guest ? "/portal/" : "/projects/") + d.id;
  const fresh = () => {
    refreshData(find(s, d.id));
    choose(
      find(s, d.id).requests?.length ? find(s, d.id).requests!.length - 1 : -1,
    );
    select(-1);
    revise(false);
    newRequest(false);
    write("");
    describe("");
    fail(false);
  };
  const run = async (fn: (data: Data) => void) => {
    wait(true);
    const ok = await change(fn);
    wait(false);
    if (ok) {
      fresh();
      window.scrollTo(0, 0);
    } else fail(true);
  };
  const current = r === latestRequest && !r?.decision;
  const manager = !guest && !actor;
  const disabled = busy || stale || !!d.delivery || d.archived;
  const canDecide = guest && current && v && v === r.versions.at(-1);
  const internal = d.requests?.[index]?.versions.at(-1);
  const outdated =
    v &&
    ((internal && !matches(s, live, internal)) ||
      JSON.stringify(v.before) !== JSON.stringify(basis(d)) ||
      v.due < day());
  const approved = d.amendments?.find((a) => a.request === r?.key);
  function openEntry(i: number) {
    if (i !== index || add || v !== r?.versions.at(-1)) {
      choose(i);
      select(-1);
      revise(false);
      write("");
      newRequest(false);
    }
    requestAnimationFrame(() =>
      document.getElementById("scopeDetail")?.focus(),
    );
  }
  return (
    <section className="scopePage">
      {manager &&
        d.reviews?.map((x) =>
          x.classification &&
          x.classification !== "included" &&
          x.classification.request === r?.key ? (
            <button
              className="link"
              key={x.key}
              onClick={() => go(feedbackUrl(d, x.key))}
            >
              {t("تصنيف التعديل", "Classify change")} · V{x.version}
            </button>
          ) : null,
        )}
      <div className="between wrap">
        <Back
          url={root}
          text={guest ? t("ملخص المشروع", "Project summary") : l(d.name)}
        />
        {!guest && (
          <button
            className="link"
            onClick={() => go("/portal/" + d.id + "?scope=latest")}
          >
            <ExternalLink />
            {t("بوابة العميل", "Client portal")}
          </button>
        )}
      </div>
      <div className="between wrap">
        <div>
          <small>
            {l(d.name)} · Q-{d.id} / V{latest(d)!.v}
          </small>
          <h1>{t("تغيير نطاق المشروع", "Project scope changes")}</h1>
        </div>
        {!!latestRequest?.decision && !add && !d.delivery && !d.archived && (
          <button className="primary" onClick={() => newRequest(true)}>
            <Plus />
            {t("طلب جديد", "New request")}
          </button>
        )}
      </div>
      {!d.delivery && !d.archived && (
        <ContractSummary
          d={d}
          current={live}
          onOpen={() => openEntry(list.length - 1)}
        />
      )}
      {(stale || failed) && (
        <div className="between wrap scopeWarning" role="alert">
          {t(
            "تغيّر السجل أو تعذّر الحفظ. راجع أحدث نسخة قبل المتابعة.",
            "Record changed or save failed. Review the latest version first.",
          )}
          <button className="outline" onClick={fresh}>
            {t("تحديث السجل", "Refresh record")}
          </button>
        </div>
      )}
      {d.delivery || d.archived ? (
        <p>
          {t(
            "هذا التسليم القديم محفوظ للقراءة فقط.",
            "This legacy handoff is read only.",
          )}
        </p>
      ) : add || !r ? (
        <div className="scopeLayout scopeCompose">
          <ContractHistory d={d} selected={-1} onSelect={openEntry} />
          <form
            className="box pad scopeNew"
            onSubmit={(e) => {
              e.preventDefault();
              run((x) =>
                requestScope(
                  x,
                  d.id,
                  token,
                  guest ? "client" : "team",
                  description,
                ),
              );
            }}
          >
            <h2 className="line">
              <GitCompareArrows />
              {t("طلب تغيير", "Request a change")}
            </h2>
            <p>
              {t(
                "صف المطلوب ليراجعه الفريق والعميل. تبقى الخطة الحالية حتى يعتمد العميل اقتراحًا.",
                "Describe the change for both parties. The current plan stays in place until the client approves a proposal.",
              )}
            </p>
            <label>
              {t("وصف التغيير", "Change description")}
              <textarea
                required
                maxLength={500}
                value={description}
                onChange={(e) => describe(e.target.value)}
              />
            </label>
            <div className="line">
              <button
                className="primary"
                disabled={disabled || !description.trim()}
              >
                {t("تسجيل الطلب", "Record request")}
              </button>
              {r && (
                <button type="button" onClick={() => newRequest(false)}>
                  {t("إلغاء", "Cancel")}
                </button>
              )}
            </div>
          </form>
        </div>
      ) : (
        <div className="scopeLayout">
          <ContractHistory d={d} selected={index} onSelect={openEntry} />
          <div className="box scopeBody" id="scopeDetail" tabIndex={-1}>
            <div className="scopeHeader">
              <div className="between wrap">
                <strong>
                  CR-{index + 1} ·{" "}
                  {r.by === "client"
                    ? t("طلب العميل", "Client request")
                    : t("طلب الفريق", "Team request")}
                </strong>
                <small>{stamp(r.at)}</small>
              </div>
              <p dir="auto">{r.description}</p>
              {v && (
                <div className="between wrap">
                  <span className="badge b1">{scopeLabel(r)}</span>
                  <select
                    aria-label={t("نسخة الاقتراح", "Proposal version")}
                    value={v.key}
                    onChange={(e) => {
                      select(
                        r.versions.findIndex((a) => a.key === e.target.value),
                      );
                      write("");
                      revise(false);
                    }}
                  >
                    {r.versions.map((x, i) => (
                      <option value={x.key} key={x.key}>
                        {en ? "V" + (i + 1) : "النسخة " + (i + 1)} ·{" "}
                        {stamp(x.at)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            {manager && current && (!v || editing) ? (
              <Proposal
                key={
                  r.key +
                  String(editing) +
                  (d.requests?.[index]?.draft?.key ?? "")
                }
                d={d}
                disabled={disabled}
                cancel={v ? () => revise(false) : undefined}
                saveDraft={(offer, raw) =>
                  run((x) =>
                    storeDraft(
                      x,
                      d.id,
                      token,
                      actor,
                      d.requests?.[index]?.draft?.key,
                      offer,
                      raw,
                    ),
                  )
                }
                save={(offer) =>
                  run((x) =>
                    propose(
                      x,
                      d.id,
                      token,
                      actor,
                      offer,
                      d.requests?.[index]?.draft?.key,
                    ),
                  )
                }
              />
            ) : !v ? (
              <div className="pad">
                <h2>
                  {t("بانتظار اقتراح المدير", "Waiting for a manager proposal")}
                </h2>
                <p>
                  {t(
                    "لا تغيير في المواعيد أو التكلفة حتى الاعتماد.",
                    "Dates and cost stay unchanged until approval.",
                  )}
                </p>
              </div>
            ) : (
              <div className="scopeReview">
                {canDecide && !disabled && (
                  <button
                    className="link jumpDecision"
                    onClick={() =>
                      document.getElementById("scopeComment")?.focus()
                    }
                  >
                    <ChevronDown />
                    {t("انتقل إلى القرار", "Go to decision")}
                  </button>
                )}
                {r.decision || v !== r.versions.at(-1) ? (
                  <details className="archivedDiff" key={v.key}>
                    <summary>
                      {t("عرض الفروق", "Show changes")} ·{" "}
                      <bdi>+ {money(v.price)}</bdi>
                    </summary>
                    <Comparison v={v} />
                  </details>
                ) : (
                  <Comparison v={v} />
                )}
                {!guest &&
                  manager &&
                  d.requests?.[index].versions.find((a) => a.key === v.key)
                    ?.privateNote && (
                    <div className="privateScope">
                      <LockKeyhole /> {t("للمدير فقط", "Manager only")} ·{" "}
                      {
                        d.requests[index].versions.find((a) => a.key === v.key)
                          ?.privateNote
                      }
                    </div>
                  )}
                {v !== r.versions.at(-1) ? (
                  <p>
                    {t(
                      "نسخة سابقة للقراءة فقط",
                      "Superseded version · Read only",
                    )}
                  </p>
                ) : r.decision ? (
                  <div
                    className={"scopeVerdict " + (approved ? "" : "declined")}
                  >
                    <h2 className="line">
                      {approved ? <CheckCircle2 /> : <X />}
                      {approved
                        ? t("ملحق رقم ", "Amendment ") + approved.number
                        : t("رُفض الاقتراح", "Proposal declined")}{" "}
                      · V{r.versions.length}
                    </h2>
                    <p>{r.decision.comment}</p>
                    {approved && manager && (
                      <WorkJump d={live} number={approved.number} />
                    )}

                    <small>
                      {stamp(r.decision.at)} ·{" "}
                      {approved
                        ? t(
                            "أُضيفت المهام وبقي العرض الأصلي محفوظًا",
                            "Tasks added. Original quote preserved.",
                          )
                        : t("لم تتغير الخطة", "Plan unchanged")}
                    </small>
                  </div>
                ) : (
                  <>
                    {manager && internal?.plan && (
                      <TeamEffect
                        data={s}
                        deal={live}
                        offer={internal}
                        slots={internal.plan.slots}
                      />
                    )}
                    {outdated && (
                      <p role="alert" className="red">
                        {t(
                          "تغيّرت الخطة أو مضى الموعد. يلزم إصدار محدّث للموافقة.",
                          "Plan changed or deadline passed. A new version is required for approval.",
                        )}
                      </p>
                    )}
                    {canDecide ? (
                      <form onSubmit={(e) => e.preventDefault()}>
                        <label>
                          {t("تعليق القرار", "Decision comment")}
                          <textarea
                            maxLength={500}
                            required
                            id="scopeComment"
                            placeholder={t(
                              "أضف تعليقًا لتفعيل القرار",
                              "Add a comment to enable your decision",
                            )}
                            value={comment}
                            onChange={(e) => write(e.target.value)}
                          />
                        </label>
                        <div className="line wrap">
                          {[true, false].map((yes) => (
                            <button
                              key={String(yes)}
                              type="button"
                              className={yes ? "primary" : "outline red"}
                              disabled={
                                disabled ||
                                !comment.trim() ||
                                (yes && !!outdated)
                              }
                              onClick={() =>
                                run((data) =>
                                  decideScope(
                                    data,
                                    d.id,
                                    token,
                                    v.key,
                                    yes,
                                    comment,
                                  ),
                                )
                              }
                            >
                              {yes ? <Check /> : <X />}
                              {yes
                                ? t("اعتماد", "Approve")
                                : t("رفض", "Decline")}{" "}
                              V{r.versions.length}
                            </button>
                          ))}
                        </div>
                      </form>
                    ) : (
                      manager && (
                        <button
                          className="outline"
                          onClick={() => revise(true)}
                        >
                          <PenLine />
                          {t("إعداد نسخة جديدة", "Revise proposal")}
                        </button>
                      )
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
type PublicOffer = ChangeRecord["versions"][number];
function Comparison({ v }: { v: PublicOffer }) {
  const b = v.before;
  return (
    <>
      <div className="scopeDelta">
        <div>
          <small>{t("الملحق المقترح", "Proposed addition")}</small>
          <h2 dir="auto">{v.output}</h2>
        </div>
        <bdi>+ {money(v.price)}</bdi>
      </div>
      <div className="scopeCompare">
        <small>{t("الأثر", "Impact")}</small>
        <small>{t("قبل", "Before")}</small>
        <small>{t("بعد", "After")}</small>
        <b>{t("النطاق", "Scope")}</b>
        <span>{b.scope.map(l).join(" · ")}</span>
        <span>
          {t("السابق مع ", "Existing + ")}
          {v.output}
        </span>
        <b>{t("المهام", "Tasks")}</b>
        <span>{b.tasks.length}</span>
        <span>{b.tasks.length + v.steps.length}</span>
        <b>{t("ساعات الملاحق", "Add-on hours")}</b>
        <span>{hr(b.hours)}</span>
        <span>{hr(b.hours + increase(v))}</span>
        <b>{t("التسليم", "Delivery")}</b>
        <span>
          {date(b.due)} <bdi>{b.due.slice(0, 4)}</bdi>
        </span>
        <span>
          {date(v.due)} <bdi>{v.due.slice(0, 4)}</bdi>
        </span>
        <b>{t("الإجمالي", "Total")}</b>
        <bdi>{money(b.cost)}</bdi>
        <bdi>{money(b.cost + v.price)}</bdi>
      </div>
      <details>
        <summary>
          {t("المهام الأصلية", "Existing tasks")} · {b.tasks.length}
        </summary>
        {b.tasks.map((title, i) => (
          <p key={i}>
            {i + 1}. {l(title)}
          </p>
        ))}
      </details>
      <strong>
        {t("المهام المضافة بالترتيب", "Additional tasks in order")}
      </strong>
      {v.dep >= 0 && (
        <small>
          {t("بعد إكمال ", "After ")}
          {l(b.tasks[v.dep])}
        </small>
      )}
      {v.steps.map((a, i) => (
        <div className="between" key={i}>
          <span>
            {i + 1}. <bdi>{a.title}</bdi>
          </span>
          <bdi>{hr(a.hours)}</bdi>
        </div>
      ))}
      <small>
        {t(
          "الساعات تخص الملاحق فقط. لا يتضمن العرض الأصلي ساعات متفقًا عليها. المبالغ تجريبية.",
          "Hours cover add-ons only. The original quote has no agreed hours. All amounts are simulated.",
        )}
      </small>
    </>
  );
}
function Proposal({
  d,
  save,
  saveDraft,
  cancel,
  disabled,
}: {
  d: Deal;
  saveDraft: (x: Offer, raw: string) => void;
  save: (x: Offer) => void;
  cancel?: () => void;
  disabled: boolean;
}) {
  const request = d.requests!.at(-1)!;
  const old = request.draft?.offer ?? request.versions.at(-1);
  const before = basis(d),
    minimum = before.due > day() ? before.due : day();
  const [output, name] = state(old?.output ?? ""),
    [steps, update] = state(old?.steps ?? [{ title: "", hours: 1 }]),
    [owner, assign] = state(old?.owner ?? d.owner),
    [dep, link] = state(old?.dep ?? d.tasks.length - 1),
    [due, move] = state(old?.due ?? plus(minimum, 2)),
    [price, cost] = state(
      request.draft?.rawPrice ?? (old ? String(old.price / 100) : ""),
    ),
    [privateNote, note] = state(old?.privateNote ?? ""),
    [manual, allocate] = state<Place[] | undefined>(old?.plan?.slots),
    [undo, remember] = state<{ due: string; manual?: Place[] }>(),
    [base, refreshPlan] = state(s),
    [focusMode, focusOn] = state(false);
  const draft: Offer = {
    output,
    steps,
    owner,
    dep,
    due,
    price: parseMoney(price),
    privateNote,
  };
  const slots = manual ?? initialSlots(draft);
  const effect = impact(base, d, draft, slots);
  const shifted = effect.signature !== impact(s, d, draft, slots).signature;
  const offer = { ...draft, plan: { slots, signature: effect.signature } };
  const suggestion =
    effect.ok || slots.some((x) => x.parts)
      ? undefined
      : alternative(base, d, draft);
  const reset = () => {
    allocate(undefined);
    remember(undefined);
  };
  const value = parseMoney(price),
    valid =
      output.trim() &&
      price.trim() &&
      (value > 0 || /^0(\.0{1,2})?$/.test(price)) &&
      steps.every((a) => a.title.trim() && a.hours > 0);
  return (
    <form
      className={"scopeReview proposalForm " + (focusMode ? "planFocus" : "")}
      onSubmit={(e) => {
        e.preventDefault();
        if (!focusMode && valid && effect.ok && !disabled && !shifted)
          save(offer);
      }}
    >
      <h2>
        {t("إعداد اقتراح", "Prepare proposal")} · V
        {(d.requests?.at(-1)?.versions.length ?? 0) + 1}
      </h2>
      <button
        type="button"
        className="outline effectToggle"
        aria-pressed={focusMode}
        onClick={() => {
          focusOn(!focusMode);
          requestAnimationFrame(() => window.scrollTo(0, 0));
        }}
      >
        <UsersRound />
        {focusMode
          ? t("العودة إلى الحقول", "Back to fields")
          : t("مراجعة عبء الفريق", "Review workload")}
      </button>
      {request.draft && (
        <small className="draftInfo">
          <LockKeyhole />
          {t("مسودة خاصة محفوظة", "Private draft saved")} ·{" "}
          {stamp(request.draft.at)}
        </small>
      )}
      <label>
        {t("المخرج الإضافي", "New deliverable")}
        <input
          required
          maxLength={200}
          value={output}
          onChange={(e) => name(e.target.value)}
        />
      </label>
      {steps.map((a, i) => (
        <div className="scopeStep" key={i}>
          <label>
            {t("المهمة ", "Task ")}
            {i + 1}
            <input
              required
              maxLength={120}
              value={a.title}
              onChange={(e) =>
                update(
                  steps.map((b, n) =>
                    n === i ? { ...a, title: e.target.value } : b,
                  ),
                )
              }
            />
          </label>
          <label>
            {t("ساعات ", "Hours ")}
            {i + 1}
            <input
              required
              type="number"
              min=".25"
              max="24"
              step=".25"
              value={a.hours || ""}
              onChange={(e) =>
                update(
                  steps.map((b, n) =>
                    n === i ? { ...a, hours: +e.target.value } : b,
                  ),
                )
              }
            />
          </label>
          {steps.length > 1 && (
            <button
              type="button"
              aria-label={t("حذف المهمة ", "Remove task ") + (i + 1)}
              onClick={() => {
                remember(undefined);
                allocate(manual?.filter((_, n) => i !== n));
                update(steps.filter((_, n) => i !== n));
              }}
            >
              <Trash2 />
            </button>
          )}
        </div>
      ))}
      {steps.length < 6 && (
        <button
          type="button"
          className="link"
          onClick={() => {
            remember(undefined);
            if (manual) allocate([...manual, { owner, date: due }]);
            update([...steps, { title: "", hours: 1 }]);
          }}
        >
          <Plus />
          {t("إضافة مهمة", "Add task")}
        </button>
      )}
      <div className="scopeFields">
        <label>
          {t("تبدأ بعد", "Start after")}
          <select value={dep} onChange={(e) => link(+e.target.value)}>
            <option value="-1">{t("مستقلة", "Independent")}</option>
            {d.tasks.map((a, i) => (
              <option key={i} value={i}>
                {l(a.title)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("المسؤول", "Owner")}
          <select
            value={owner}
            onChange={(e) => {
              reset();
              assign(+e.target.value);
            }}
          >
            <Options items={people} />
          </select>
        </label>
        <label>
          {t("موعد التسليم", "Delivery date")}
          <input
            required
            type="date"
            min={minimum}
            value={due}
            onChange={(e) => {
              reset();
              move(e.target.value);
            }}
          />
        </label>
        <label>
          {t("التكلفة الإضافية بالريال", "Additional cost (SAR)")}
          <input
            required
            type="number"
            min={0}
            max={1000000}
            step=".01"
            value={price}
            onChange={(e) => cost(e.target.value)}
          />
        </label>
      </div>
      <label>
        {t("ملاحظة للمدير فقط", "Manager note")}
        <input
          maxLength={500}
          value={privateNote}
          onChange={(e) => note(e.target.value)}
        />
      </label>
      {due < minimum && (
        <p className="red" role="alert">
          {t("اختر موعدًا من ", "Choose a deadline from ")}
          {date(minimum, true)}
        </p>
      )}
      {due >= minimum && (
        <TeamEffect
          data={base}
          deal={d}
          offer={draft}
          slots={slots}
          assign={(next) => {
            remember({ due, manual });
            allocate(next);
          }}
        />
      )}
      {shifted && (
        <div role="alert" className="scopeWarning">
          {t(
            "تغيّر توافر الفريق. راجع الخطة من جديد.",
            "Team availability changed. Review the plan again.",
          )}
          <button
            className="outline"
            type="button"
            onClick={() => refreshPlan(s)}
          >
            {t("تحديث العبء", "Refresh workload")}
          </button>
        </div>
      )}
      {!shifted && suggestion && due >= minimum && (
        <section className="planSuggestion">
          <h3 className="line">
            <CalendarClock />
            {suggestion.due === due
              ? t("توزيع بديل بنفس الموعد", "Redistribute by the same deadline")
              : t("موعد بديل", "Alternative deadline") +
                " · " +
                date(suggestion.due)}
          </h3>
          {suggestion.slots.map((slot, i) => (
            <p key={i}>
              <strong dir="auto">
                {i + 1}. {steps[i].title || t("مهمة", "Task")}
              </strong>
              {l(people[slot.owner])} · {date(slot.date)} · {hr(steps[i].hours)}
            </p>
          ))}
          <button
            type="button"
            className="outline"
            onClick={() => {
              remember({ due, manual });
              allocate(suggestion.slots);
              move(suggestion.due);
            }}
          >
            {t("معاينة الاقتراح", "Preview suggestion")}
          </button>
        </section>
      )}
      {focusMode && effect.ok && !shifted && (
        <section className="planSuggestion fitSummary">
          <h3 className="line">
            <CheckCircle2 />
            {t("توزيع ضمن السعة", "Within capacity")}
          </h3>
          <p>
            {t("المهام", "Tasks")} · {steps.length}
          </p>
          <p>
            {t("الوقت الإضافي", "Added hours")} · {hr(increase(draft))}
          </p>
          <p>
            {t("التسليم", "Delivery")} · {date(due, true)}
          </p>
          <button
            type="button"
            className="primary"
            onClick={() => {
              focusOn(false);
              requestAnimationFrame(() =>
                document.querySelector<HTMLElement>(".storePlan")?.focus(),
              );
            }}
          >
            {t("متابعة إعداد النسخة", "Continue to proposal")}
          </button>
        </section>
      )}
      {!suggestion &&
        !effect.ok &&
        !shifted &&
        due >= minimum &&
        !slots.some((x) => x.parts) &&
        !slots.some((_, i) => distribute(base, d, draft, slots, i)?.parts) && (
          <p className="scopeWarning" role="alert">
            {t(
              "تعذّر إيجاد توزيع مناسب. راجع الساعات أو قسّم المهمة أو غيّر الموعد.",
              "No available plan found. Check hours, split a task or change the deadline.",
            )}
          </p>
        )}
      {undo && (
        <button
          type="button"
          className="link undoPlan"
          onClick={() => {
            move(undo.due);
            allocate(undo.manual);
            remember(undefined);
          }}
        >
          <Undo2 />
          {t("تراجع عن المعاينة", "Undo preview")}
        </button>
      )}
      <button
        type="button"
        className="outline storePlan"
        disabled={disabled}
        onClick={() => saveDraft(offer, price)}
      >
        <LockKeyhole />
        {t("حفظ مسودة خاصة", "Save private draft")}
      </button>
      {valid && due >= minimum && (
        <Comparison
          v={{ output, steps, price: value, due, dep, before, key: "", at: 0 }}
        />
      )}
      <div className="line wrap">
        <button
          className="primary"
          disabled={
            disabled || !valid || shifted || !effect.ok || due < minimum
          }
        >
          {t("إتاحة للعميل", "Publish to local portal")}
        </button>
        {cancel && (
          <button type="button" onClick={cancel}>
            {t("إلغاء", "Cancel")}
          </button>
        )}
      </div>
    </form>
  );
}
function ContractSummary({
  d,
  current,
  onOpen,
}: {
  d: Deal;
  current: Deal;
  onOpen: () => void;
}) {
  const { signed, approved: a, pending: p } = statement(d);
  const b = balance(revision(d) === revision(current) ? current : d);
  return (
    <section
      className="contractSummary"
      aria-label={t("ملخص العقد", "Contract summary")}
    >
      <div className="contractTotals">
        <div>
          <span>{t("الإجمالي المعتمد", "Approved total")}</span>
          <strong dir="auto" data-approved={a.cost}>
            {money(a.cost)}
          </strong>
          <small>
            {t("الأصل", "Original")} <bdi>{money(signed)}</bdi> ·{" "}
            {t("الملاحق", "Add-ons")} <bdi>{money(a.cost - signed)}</bdi>
          </small>
        </div>
        <div>
          <span>{t("المتبقي", "Outstanding")}</span>
          <strong data-balance={b.remaining}>{money(b.remaining)}</strong>
          <small>
            {t("المسجّل", "Recorded")} <bdi>{money(b.paid)}</bdi>
          </small>
        </div>
        <div>
          <span>{t("موعد التسليم", "Delivery date")}</span>
          <strong>
            {date(a.due)} {a.due.slice(0, 4)}
          </strong>
          <small>
            {t("المهام", "Tasks")} {a.tasks.length} · {t("الملاحق", "Add-ons")}{" "}
            {d.amendments?.length ?? 0}
          </small>
        </div>
      </div>
      {p ? (
        <button className="contractPending" onClick={onOpen}>
          <GitCompareArrows />
          <strong>
            {p.stale
              ? t("يلزم تحديث الاقتراح", "Proposal needs revision")
              : t("التغيير المقترح", "Proposed change")}
          </strong>
          <bdi>+ {money(p.price)}</bdi>
          {!p.stale && (
            <>
              <span>
                {t("الإجمالي عند القبول", "If approved")}{" "}
                <bdi>{money(p.cost)}</bdi>
              </span>
              <span>
                {t("مهام إضافية", "New tasks")} {p.tasks}
              </span>
              <span>
                {t("التسليم", "Delivery")} {date(p.due)} {p.due.slice(0, 4)}
              </span>
            </>
          )}
          {en ? <ChevronRight /> : <ChevronLeft />}
        </button>
      ) : (
        <div className="noPending">
          <CheckCircle2 />
          {d.requests?.length && !d.requests.at(-1)?.decision
            ? t(
                "الطلب مفتوح دون اقتراح مالي حتى الآن",
                "Request open · No proposal yet",
              )
            : t("لا تغييرات معلّقة", "No pending changes")}
        </div>
      )}
    </section>
  );
}
function ContractHistory({
  d,
  selected,
  onSelect,
}: {
  d: Deal;
  selected: number;
  onSelect: (n: number) => void;
}) {
  const { signed, entries } = statement(d);
  const [all, expand] = state(false);
  const q = latest(d)!;
  return (
    <aside className={"box contractHistory " + (all ? "all" : "")}>
      <h2 className="line">
        <History />
        {t("سجل العقد", "Contract timeline")}
      </h2>
      <div className="originalDeal">
        <div className="between">
          <strong>{t("العقد الأصلي", "Original contract")}</strong>
          <bdi>{money(signed)}</bdi>
        </div>
        <small>
          <bdi>
            Q-{d.id} / V{q.v}
          </bdi>{" "}
          · {date(d.since)} {d.since.slice(0, 4)}
        </small>
      </div>
      {!entries.length && (
        <p className="pad">
          {t(
            "سيظهر هنا كل طلب مع قراره وقيمته.",
            "Requests and decisions will appear here.",
          )}
        </p>
      )}
      {entries.length > 2 && (
        <button
          className="expandHistory"
          aria-expanded={all}
          onClick={() => expand(!all)}
        >
          <ChevronDown />
          {all
            ? t("اختصار السجل", "Show less")
            : t("كل الطلبات", "Show all requests") +
              " (" +
              entries.length +
              ")"}
        </button>
      )}
      {entries.map((row, i) => (
        <button
          key={row.number}
          aria-pressed={selected === i}
          data-request={row.number}
          className={
            "historyEntry " +
            (i < entries.length - 2 ? "earlier " : "") +
            (row.accepted === false
              ? "declinedRow"
              : row.accepted
                ? "approvedRow"
                : "pendingRow")
          }
          onClick={() => onSelect(i)}
        >
          <div className="between">
            <bdi>
              CR-{row.number}
              {row.version ? " · V" + row.version : ""}
            </bdi>
            <span>
              {row.amendment
                ? t("ملحق ", "Amendment ") + row.amendment
                : row.accepted === false
                  ? t("مرفوض", "Declined")
                  : t("مفتوح", "Open")}
            </span>
          </div>
          <strong dir="auto">{row.output}</strong>
          <div className="between">
            <small>{stamp(row.at)}</small>
            <bdi>{row.price === undefined ? "—" : money(row.price)}</bdi>
          </div>
          {row.accepted !== undefined && (
            <small>
              {row.accepted
                ? t("المعتمد بعد القرار", "Total after approval")
                : t("الإجمالي دون تغيير", "Total unchanged")}{" "}
              · <bdi>{money(row.total)}</bdi>
            </small>
          )}
        </button>
      ))}
    </aside>
  );
}
function WorkJump({ d, number }: { d: Deal; number: number }) {
  const weeks = [
    ...new Set(
      d.tasks
        .filter((x) => x.amendment === number)
        .flatMap((x) => workDates(x).map((v) => period(v, true)[0])),
    ),
  ].sort();
  return (
    <div className="line wrap">
      {weeks.map((start) => (
        <button
          className="outline"
          key={start}
          onClick={() =>
            go(
              "/workload?date=" +
                start +
                "&project=" +
                d.id +
                "&amendment=" +
                number,
            )
          }
        >
          <CalendarDays />
          {t("أسبوع الفريق", "Team week")} · {date(start)}
        </button>
      ))}
    </div>
  );
}
function TeamEffect({
  data,
  deal,
  offer,
  slots,
  assign,
}: {
  data: Data;
  deal: Deal;
  offer: Offer;
  slots: Place[];
  assign?: (slots: Place[]) => void;
}) {
  const effect = impact(data, deal, offer, slots);
  const set = (n: number, p: Place) =>
    assign?.(slots.map((x, i) => (i === n ? p : x)));
  const days = effect.rows.flatMap((x) => x.days);
  const prev = deal.tasks[offer.dep];
  const over = days.filter((c) => c.after > c.capacity);
  return (
    <section className="teamEffect">
      <div className="effectHead">
        <div className="between wrap">
          <h3 className="line">
            <UsersRound />
            {t("أثر الملحق على الفريق", "Team workload impact")}
          </h3>
          <small className="line">
            <LockKeyhole />
            {t("للمدير فقط", "Manager only")}
          </small>
        </div>
        <p>
          {t("أيام العمل المحددة", "Selected work days")} ·{" "}
          {effect.dates.map((x) => date(x)).join(" / ")}
        </p>
      </div>
      <div className="effectTable">
        <small>{t("العضو", "Member")}</small>
        <small>{t("قبل", "Before")}</small>
        <small>{t("بعد", "After")}</small>
        <small>{t("السعة", "Capacity")}</small>
        {effect.rows.map((x) => (
          <React.Fragment key={x.owner}>
            <div className="line">
              <Avatar i={x.owner} />
              <b>{l(people[x.owner])}</b>
            </div>
            <span>{hr(x.before)}</span>
            <strong
              className={x.days.some((c) => c.after > c.capacity) ? "red" : ""}
            >
              {hr(x.after)}
              {x.after > x.before && x.before > 0 && (
                <small dir="ltr">+{hr(x.after - x.before)}</small>
              )}
            </strong>
            <span className="capacityScale">
              {hr(x.capacity)}
              <span aria-hidden="true">
                <span
                  style={{
                    width:
                      Math.min(
                        100,
                        x.capacity
                          ? (x.after / x.capacity) * 100
                          : x.after
                            ? 100
                            : 0,
                      ) + "%",
                    background:
                      x.after > x.capacity ? "var(--red)" : "var(--green)",
                  }}
                />
              </span>
            </span>
          </React.Fragment>
        ))}
      </div>
      <div
        className={"effectStatus " + (effect.ok ? "" : "risk")}
        aria-live="polite"
      >
        <b className="line">
          {effect.ok ? <CheckCircle2 /> : <CircleAlert />}
          {effect.ok
            ? t("يمكن جدولة المهام", "Tasks fit the plan")
            : t("راجع التوزيع", "Review allocation")}
        </b>
        <span>
          {t("أيام تجاوز السعة حسب العضو", "Days over capacity by member")} ·{" "}
          {t("قبل", "Before")} {days.filter((c) => c.free < 0).length} ·{" "}
          {t("بعد", "After")} {over.length}
        </span>
        {over.map((c) => (
          <p key={c.date + c.owner}>
            {l(people[c.owner])} · {date(c.date)} ·{" "}
            {c.capacity
              ? hr(c.after - c.capacity) + t(" فوق السعة", " over")
              : t("لا توافر", "Unavailable")}
          </p>
        ))}
        {days
          .filter((c) => c.unknown > 0)
          .map((c) => (
            <p key={c.date + c.owner}>
              {l(people[c.owner])} · {date(c.date)} ·{" "}
              {t("مهام غير مقدّرة", "Unestimated tasks")} {c.unknown}
            </p>
          ))}
        {effect.problems.map(({ i, reason, delta }) => (
          <p key={i} className="splitReason">
            {t("المهمة ", "Task ")}
            {i + 1} ·{" "}
            {reason === "duplicate"
              ? t(
                  "اختر تاريخًا مختلفًا لكل حصة",
                  "Choose a different date for each portion",
                )
              : reason === "order"
                ? t(
                    "رتّب الحصص من الأقدم إلى الأحدث",
                    "Put work days in chronological order",
                  )
                : reason === "date"
                  ? t("أكمل تاريخ كل حصة", "Enter every work date")
                  : reason === "quarter"
                    ? t(
                        "أدخل ساعات موجبة بمضاعفات ربع ساعة",
                        "Use positive quarter-hour increments",
                      )
                    : delta > 0
                      ? hr(delta) +
                        t(
                          " لم توزّع بعد. غيّر التوافر أو الموعد.",
                          " still unallocated. Adjust availability or the deadline.",
                        )
                      : hr(-delta) + t(" فوق التقدير", " above the estimate")}
          </p>
        ))}
        {effect.invalid && !effect.problems.length && (
          <p>
            {t(
              "راجع الساعات وترتيب الأيام بين التبعية والتسليم.",
              "Check hours and work dates against the dependency and deadline.",
            )}
          </p>
        )}
      </div>
      <div className="stepPlan">
        <small>
          {prev
            ? t("بعد إكمال ", "After ") +
              l(prev.title) +
              " · " +
              date(when(prev))
            : t("بداية مستقلة", "Independent start")}{" "}
          · {t("التسليم", "Delivery")} {date(offer.due)}
        </small>
        {slots.map((slot, i) => (
          <div key={i}>
            <div className="between">
              <b dir="auto">
                {i + 1}. {offer.steps[i].title || t("مهمة", "Task")}
              </b>
              <bdi>{hr(offer.steps[i].hours)}</bdi>
            </div>
            {i > 0 && (
              <small>
                {t("بعد المهمة ", "After task ")}
                {i}
              </small>
            )}
            {assign && !slot.parts ? (
              <div className="slotControls">
                <select
                  aria-label={t("منفذ المهمة ", "Assignee ") + (i + 1)}
                  value={slot.owner}
                  onChange={(e) => set(i, { ...slot, owner: +e.target.value })}
                >
                  <Options items={people} />
                </select>
                <input
                  aria-label={t("يوم المهمة ", "Work day ") + (i + 1)}
                  type="date"
                  min={i ? slots[i - 1].date : effect.start}
                  max={offer.due}
                  value={slot.date}
                  onChange={(e) => set(i, { ...slot, date: e.target.value })}
                />
              </div>
            ) : (
              <span>
                {l(people[slot.owner])} ·{" "}
                <span className="slotRange">
                  {slot.parts?.[0].date ? date(slot.parts[0].date) + " – " : ""}
                  {slot.date ? date(slot.date) : "—"}
                </span>
              </span>
            )}
            <SplitEditor
              data={data}
              deal={deal}
              offer={offer}
              slots={slots}
              index={i}
              change={assign ? (x) => set(i, x) : undefined}
            />
          </div>
        ))}
        <small>
          {t(
            "معاينة فقط حتى اعتماد العميل. أوقات الفريق لا تظهر في البوابة.",
            "Preview only until client approval. Team schedules stay private.",
          )}
        </small>
      </div>
    </section>
  );
}
function SplitEditor({
  data,
  deal,
  offer,
  slots,
  index,
  change,
}: {
  data: Data;
  deal: Deal;
  offer: Offer;
  slots: Place[];
  index: number;
  change?: (slot: Place) => void;
}) {
  const slot = slots[index],
    { owner, parts } = slot,
    hours = offer.steps[index].hours;
  const suggested = distribute(data, deal, offer, slots, index);
  const { start, end } = splitWindow(deal, offer, slots, index);
  if (!parts)
    return change && suggested?.parts ? (
      <div className="splitHint">
        <span>
          {suggested.parts
            .map((p) => date(p.date) + " · " + hr(p.hours))
            .join(" / ")}
        </span>
        <button
          className="outline"
          type="button"
          onClick={() =>
            change({ owner, date: suggested.date, parts: suggested.parts })
          }
        >
          <GitCompareArrows />
          {t("تقسيم على الأيام", "Split across days")}
        </button>
      </div>
    ) : null;
  const effect = impact(data, deal, offer, slots);
  const assigned = parts.reduce((n, p) => n + p.hours, 0),
    left = hours - assigned;
  const write = (next: typeof parts) =>
    change?.({ owner, date: next.at(-1)!.date, parts: next });
  return (
    <div className="splitEditor">
      <div className="splitTotal">
        <strong>{t("توزيع المهمة", "Task allocation")}</strong>
        <bdi>
          {hr(assigned)} / {hr(hours)}
        </bdi>
      </div>
      <div className="splitMeter" aria-hidden="true">
        {parts.map((p, i) => (
          <span
            key={i}
            style={{
              width: Math.min(100, (100 * p.hours) / (hours || 1)) + "%",
            }}
          />
        ))}
      </div>
      <div
        role="status"
        className={left ? "red partRemaining" : "partRemaining"}
      >
        {left < 0
          ? t("زيادة ", "Excess ") + hr(-left)
          : t("المتبقي ", "Remaining ") + hr(left)}
      </div>
      {parts.map((p, i) => {
        const daily = effect.rows[owner].days.find((x) => x.date === p.date);
        const free = daily ? daily.capacity - daily.after : 0;
        return (
          <div className="partLine" key={i}>
            {change ? (
              <div className="partFields">
                <label>
                  {t("اليوم ", "Day ")}
                  {i + 1}
                  <input
                    type="date"
                    required
                    min={i ? plus(parts[i - 1].date || start, 1) : start}
                    max={
                      i < parts.length - 1
                        ? plus(parts[i + 1].date || end, -1)
                        : end
                    }
                    value={p.date}
                    onChange={(e) =>
                      write(
                        parts.map((v, n) =>
                          n === i ? { ...v, date: e.target.value } : v,
                        ),
                      )
                    }
                  />
                </label>
                <label>
                  {t("ساعات اليوم ", "Day hours ")}
                  {i + 1}
                  <input
                    type="number"
                    min=".25"
                    max="24"
                    step=".25"
                    required
                    value={p.hours || ""}
                    onChange={(e) =>
                      write(
                        parts.map((v, n) =>
                          n === i ? { ...v, hours: +e.target.value } : v,
                        ),
                      )
                    }
                  />
                </label>
              </div>
            ) : (
              <b>
                {date(p.date)} · {hr(p.hours)}
              </b>
            )}
            {daily && (
              <div className="between wrap">
                <small className={free < 0 ? "red" : ""}>
                  {t("الحمل", "Load")}{" "}
                  <bdi>
                    {daily.after} / {hr(daily.capacity)}
                  </bdi>{" "}
                  · {free < 0 ? t("تجاوز", "Over") : t("شاغر", "Free")}{" "}
                  {hr(Math.abs(free))}
                </small>
                {change && left > 0 && free >= left && !daily.unknown && (
                  <button
                    type="button"
                    className="link"
                    onClick={() =>
                      write(
                        parts.map((v, n) =>
                          i === n ? { ...v, hours: v.hours + left } : v,
                        ),
                      )
                    }
                  >
                    {t("إكمال المتبقي", "Fill remaining")}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
      {change && (
        <div className="line wrap">
          <button
            className="link"
            type="button"
            onClick={() => change({ date: offer.due, owner })}
          >
            {t("إلغاء التقسيم", "Remove split")}
          </button>
          {suggested?.parts && (
            <button
              className="outline"
              type="button"
              onClick={() =>
                change({ owner, date: suggested.date, parts: suggested.parts })
              }
            >
              {t("توزيع تلقائي", "Auto-fill")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
export function ChangeReview({ d }: { d: Deal }) {
  const params = new URLSearchParams(location.search);
  const r = d.reviews?.find((x) => x.key === params.get("key"));
  const before = basis(d);
  const min = before.due > day() ? before.due : day();
  const [amount, enter] = state(""),
    [due, move] = state(min),
    [description, set] = state(r?.decision?.comment.slice(0, 500) ?? "");
  const [processing, wait] = state(false);
  if (!r || r.decision?.kind !== "changes")
    return (
      <>
        <Back url="/deliveries" />
        <Empty />
      </>
    );
  const token = revision(d),
    key = r.key,
    type = r.classification;
  const request =
    type && type !== "included"
      ? d.requests?.find((x) => x.key === type.request)
      : null;
  const open = d.requests?.at(-1);
  const current = d.reviews?.at(-1) === r && !d.archived && !d.delivery;
  const price = parseMoney(amount);
  const validPrice = price > 0 && price <= 100000000;
  const back = new URLSearchParams({
    review: String(r.phase + 1),
    version: r.key,
  });
  const from = params.get("from");
  if (from?.startsWith("/deliveries?")) back.set("from", from);
  const run = async (choice: Parameters<typeof classifyFeedback>[5]) => {
    wait(true);
    await change((x) => classifyFeedback(x, d.id, token, actor, key, choice));
    wait(false);
  };
  return (
    <section className="feedbackPage">
      <Back
        url={"/projects/" + d.id + "?" + back}
        text={t("مراجعة المرحلة", "Phase review")}
      />
      <article className="box pad">
        <small>
          {l(d.name)} · Q-{d.id} / V{r.quote} · {t("المرحلة", "Phase")}{" "}
          {r.phase + 1} · V{r.version}
        </small>
        <h1>{t("تصنيف التعديل", "Classify change")}</h1>
        <p className="feedbackQuote">{r.decision.comment}</p>
        {request ? (
          <>
            <h2>
              {t("ملحق النطاق", "Scope amendment")} · {request.number}
            </h2>
            <div className="actions">
              <button
                className="primary"
                onClick={() =>
                  go("/projects/" + d.id + "?scope=" + request.key)
                }
              >
                {t("مراجعة الملحق", "Review amendment")}
              </button>
              {request.draft && !request.versions.length && (
                <button
                  className="outline"
                  disabled={processing}
                  onClick={() => run({ cancel: request.draft!.key })}
                >
                  {t("إلغاء مسودة الملحق", "Cancel amendment draft")}
                </button>
              )}
            </div>
          </>
        ) : type === "included" ? (
          <>
            <h2>{t("ضمن الاتفاق", "Included")}</h2>
            <p>
              {t(
                "لم يغيّر هذا التصنيف سعر العقد أو موعد التسليم.",
                "This classification did not change the price or deadline.",
              )}
            </p>
            <aside className="feedbackQuote">
              <small>
                {t(
                  "العقد الحالي بعد الملاحق المعتمدة",
                  "Current contract including approved amendments",
                )}
              </small>
              {money(before.cost)} · {date(before.due, true)}
            </aside>
            {current && (
              <button
                className="outline"
                disabled={processing}
                onClick={() => run("undo")}
              >
                {t("تراجع عن التصنيف", "Undo classification")}
              </button>
            )}
          </>
        ) : !current ? (
          <p>{t("نسخة سابقة للقراءة فقط", "Previous version, read only")}</p>
        ) : (
          <>
            <button
              disabled={processing}
              className="primary"
              onClick={() => run("included")}
            >
              {t(
                "ضمن الاتفاق · دون تغيير السعر والموعد",
                "Included · keep price and date",
              )}
            </button>
            <hr />
            <h2>{t("اقتراح ملحق", "Propose amendment")}</h2>
            {open && !open.decision ? (
              <button
                className="link"
                onClick={() => go("/projects/" + d.id + "?scope=latest")}
              >
                {t(
                  "راجع طلب النطاق المفتوح أولًا",
                  "Review the open request first",
                )}
              </button>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  run({ description, due, price });
                }}
              >
                <label>
                  {t("وصف الطلب المرئي للعميل", "Client-visible description")}
                  <textarea
                    maxLength={500}
                    value={description}
                    onChange={(e) => set(e.target.value)}
                  />
                </label>
                <label>
                  {t(
                    "الزيادة بالريال (حتى مليون)",
                    "Additional SAR (up to 1 million)",
                  )}
                  <input
                    inputMode="decimal"
                    dir="ltr"
                    value={amount}
                    onChange={(e) => enter(e.target.value)}
                  />
                </label>
                <label>
                  {t("موعد التسليم المقترح", "Proposed delivery")}
                  <input
                    type="date"
                    min={min}
                    value={due}
                    onChange={(e) => move(e.target.value)}
                  />
                </label>
                <div className="feedbackQuote" role="status">
                  <small>{t("الحالي", "Current")}</small>
                  {money(before.cost)} · {date(before.due, true)}
                  <small>{t("بعد الموافقة", "If approved")}</small>
                  <strong>
                    {validPrice && due >= min
                      ? money(before.cost + price) + " · " + date(due, true)
                      : t(
                          "أدخل سعرًا وموعدًا صالحين",
                          "Enter a valid price and date",
                        )}
                  </strong>
                </div>
                <small>
                  {t(
                    "يظهر وصف الطلب في البوابة. تبقى تفاصيل المسودة خاصة حتى نشر الاقتراح.",
                    "Only the request description appears in the portal until the proposal is shared.",
                  )}
                </small>
                <button
                  className="outline"
                  disabled={
                    processing ||
                    !validPrice ||
                    due < min ||
                    !description.trim()
                  }
                >
                  {t("إنشاء الطلب ومسودة الملحق", "Create request and draft")}
                </button>
              </form>
            )}
          </>
        )}
      </article>
    </section>
  );
}
