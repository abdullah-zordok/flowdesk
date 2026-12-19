import {
  type Label,
  type Quote,
  clients,
  contacts,
  subtotal,
  total,
  type Deal,
  latest,
  expired,
  day,
  fresh,
  save,
  portal,
  decide,
} from "./domain.ts";
import {
  id,
  qstate,
  l,
  t,
  date,
  money,
  edit,
  find,
  s,
  Back,
  Print,
  PortalButton,
  Empty,
  Progress,
  ReviewStrip,
  ScopeLink,
  Summary,
  statuses,
  Dialog,
  en,
  actor,
  go,
  locale,
} from "./ui.tsx";
import React, { useState as state } from "react";
import { kits, insert, services, milestones } from "./catalog.ts";
import { quoteComparison, type QuoteComparison } from "./quoteDiff.ts";
import {
  PenLine,
  Send,
  Layers,
  Trash2,
  Plus,
  FileText,
  CheckCircle2,
  Check,
  Monitor,
  PenTool,
  Smartphone,
  GitCompareArrows,
  ChevronDown,
} from "lucide-react";

function Sheet({ name, client, q }: { name: Label; client: number; q: Quote }) {
  return (
    <article className="sheet box pad" tabIndex={-1}>
      <div className="between wrap">
        <strong dir="ltr">
          <img className="paperMark" src="/brand/mark.svg" alt="" /> FlowDesk /
          Q-{id} · V{q.v}
        </strong>
        <span className="badge b1">{qstate(q)}</span>
      </div>
      <h1>{l(name)}</h1>
      <p>
        {l(clients[client])} · {l(contacts[client])}
      </p>
      <small>
        {t("عرض سعر تجريبي صالح حتى ", "Demo quote valid until ")}
        {date(q.until, true)}
      </small>
      <table>
        <thead>
          <tr>
            {[
              t("البند", "Item"),
              t("الكمية", "Qty"),
              t("السعر", "Rate"),
              t("المجموع", "Amount"),
            ].map((n) => (
              <th key={n}>{n}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {q.lines.map((a, i) => (
            <tr key={i}>
              <td>{l(a.title)}</td>
              <td>{a.qty / 100}</td>
              <td>{money(a.price)}</td>
              <td>{money(subtotal(a))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="between">
        <span>{t("الخصم", "Discount")}</span>
        <b>{q.off}%</b>
      </div>
      <h2 className="between">
        <span>{t("الإجمالي", "Total")}</span>
        <bdi>{money(total(q))}</bdi>
      </h2>
      <ScopePreview q={q} />
      <p>
        <bdi dir="auto">{q.note}</bdi>
      </p>
      <strong>{t("الشروط", "Terms")}</strong>
      <p>
        <bdi dir="auto">{l(q.terms)}</bdi>
      </p>
    </article>
  );
}
export function QuotePage({ d }: { d: Deal }) {
  const old = latest(d);
  const [live, toggleLive] = state(false);
  const [picking, picker] = state(false),
    [generation, bump] = state(0);
  const wanted = new URLSearchParams(location.search).get("kit"),
    solo = new URLSearchParams(location.search).get("service");
  const [base, snapshot] = state(old),
    [q, put] = state<Quote>(() =>
      old
        ? {
            ...old,
            v: old.v + Number(old.state !== "draft"),
            until: expired(old) ? day(14) : old.until,
            state: "draft",
            reply: "",
          }
        : wanted !== null && kits[+wanted]
          ? insert(fresh(), "kit", +wanted)
          : solo !== null && services[+solo]
            ? insert({ ...fresh(), off: 0, lines: [] }, "service", +solo)
            : fresh(),
    );
  const [view, preview] = state(old?.state !== "draft" && old ? old.v : 0);
  const lines = q.lines,
    shown = d.quotes.find((a) => a.v === view);
  const update = (i: number, w: Partial<Quote["lines"][number]>) =>
    put({ ...q, lines: lines.map((a, k) => (k === i ? { ...a, ...w } : a)) });
  const commit = async (send: boolean) => {
    if (
      await edit(d, (x, data) => {
        if (JSON.stringify(latest(x)) !== JSON.stringify(base)) throw Error();
        save(data, x, shown ?? q, send);
      })
    ) {
      toggleLive(false);
      snapshot(latest(find(s, d.id)));
      preview((shown ?? q).v);
    }
  };
  let amount = "—";
  try {
    amount = money(total(q));
  } catch {}
  return (
    <div className={shown ? "narrow" : "composer"}>
      <Back url={"/pipeline/" + id} text={t("الفرصة", "Opportunity")} />
      <div className="between wrap">
        <h1>
          {t("عرض سعر", "Quote")} <bdi>Q-{id}</bdi>
        </h1>
        {old && (
          <select
            aria-label={t("الإصدارات", "Versions")}
            value={view}
            onChange={(e) => preview(+e.target.value)}
          >
            {!view && <option value={0}>{t("تحرير", "Editing")}</option>}
            {d.quotes.map((a) => (
              <option key={a.v} value={a.v}>
                V{a.v} · {qstate(a)}
              </option>
            ))}
          </select>
        )}
      </div>
      {old?.reply && (
        <p className="notice">
          {t("تعليق العميل", "Client feedback")} · {old.reply}
        </p>
      )}
      {shown ? (
        <>
          {shown !== old && (
            <p className="notice">
              {t(
                "إصدار سابق غير متاح للاعتماد",
                "Superseded version · approval unavailable",
              )}
            </p>
          )}
          <QuoteChanges key={shown.v} diff={quoteComparison(d, shown.v)} />
          <Sheet name={d.name} client={d.client} q={shown} />
          <div className="actions sticky">
            <Print />
            {shown === old && (
              <>
                {old.state !== "accepted" && (
                  <button
                    className="outline"
                    onClick={() => {
                      snapshot(old);
                      put({
                        ...old,
                        state: "draft",
                        reply: "",
                        until: expired(old) ? day(14) : old.until,
                        v: old.v + Number(old.state !== "draft"),
                      });
                      preview(0);
                    }}
                  >
                    <PenLine />
                    {old.state === "draft"
                      ? t("تعديل", "Edit")
                      : t("إصدار جديد", "New version")}
                  </button>
                )}
                {old.state === "draft" ? (
                  <button className="primary" onClick={() => commit(true)}>
                    <Send />
                    {t("إرسال للبوابة", "Send to portal")}
                  </button>
                ) : (
                  <PortalButton d={d} />
                )}
              </>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="tabs quoteSwitch">
            <button
              className={!live ? "active" : ""}
              onClick={() => toggleLive(false)}
            >
              {t("تحرير البنود", "Edit items")}
            </button>
            <button
              className={live ? "active" : ""}
              onClick={() => toggleLive(true)}
            >
              {t("معاينة حية", "Live preview")}
            </button>
          </div>
          <div className={"splitQuote " + (live ? "previewing" : "")}>
            <form
              className="box pad"
              onSubmit={(e) => {
                e.preventDefault();
                commit(
                  (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
                    "value",
                  ) === "send",
                );
              }}
            >
              <h2>
                {l(d.name)} · {l(clients[d.client])}
              </h2>
              <div className="between wrap insert">
                <button
                  type="button"
                  className="outline link"
                  onClick={() => picker(true)}
                >
                  <Layers />
                  {t("اختيار من الكتالوج", "Choose from catalog")}
                </button>
                {q.bundle && <strong>{l(q.bundle)}</strong>}
              </div>
              {picking && (
                <CatalogPicker
                  q={q}
                  close={() => picker(false)}
                  apply={(next) => {
                    put(next);
                    bump(generation + 1);
                    picker(false);
                  }}
                />
              )}
              {lines.map((a, i) => (
                <div
                  className="item"
                  key={generation + "-" + lines.length + "-" + i}
                >
                  <label>
                    {t("البند", "Item")} {i + 1}
                    <input
                      required
                      maxLength={160}
                      value={l(a.title)}
                      onChange={(e) => update(i, { title: e.target.value })}
                    />
                  </label>
                  <label>
                    {t("الكمية", "Quantity")}
                    <input
                      required
                      type="number"
                      min=".01"
                      step=".01"
                      max="1000"
                      defaultValue={a.qty / 100}
                      key={a.qty === -1 ? "invalid" : "qty"}
                      onChange={(e) =>
                        update(i, { qty: Math.round(+e.target.value * 100) })
                      }
                    />
                  </label>
                  <label>
                    {t("السعر (ر.س.)", "Rate (SAR)")}
                    <input
                      required
                      type="number"
                      min="0"
                      max="1000000"
                      step=".01"
                      defaultValue={a.price / 100}
                      onChange={(e) =>
                        update(i, { price: Math.round(+e.target.value * 100) })
                      }
                    />
                  </label>
                  <button
                    type="button"
                    aria-label={t("إزالة البند", "Remove item")}
                    disabled={lines.length === 1}
                    onClick={() =>
                      put({
                        ...q,
                        bundle: undefined,
                        lines: lines.filter((_, k) => k !== i),
                      })
                    }
                  >
                    <Trash2 />
                  </button>
                </div>
              ))}
              <button
                className="link"
                type="button"
                disabled={lines.length >= 50}
                onClick={() =>
                  put({
                    ...q,
                    lines: [...lines, { title: "", qty: 100, price: 0 }],
                  })
                }
              >
                <Plus />
                {t("إضافة بند", "Add item")}
              </button>
              <div className="columns">
                <label>
                  {t("الخصم %", "Discount %")}
                  <input
                    required
                    type="number"
                    min="0"
                    max="100"
                    value={q.off}
                    onChange={(e) => put({ ...q, off: +e.target.value })}
                  />
                </label>
                <label>
                  {t("صالح حتى", "Valid until")}
                  <input
                    required
                    type="date"
                    value={q.until}
                    onChange={(e) => put({ ...q, until: e.target.value })}
                  />
                </label>
              </div>
              <label>
                {t("ملاحظات للعميل", "Client notes")}
                <textarea
                  value={q.note}
                  onChange={(e) => put({ ...q, note: e.target.value })}
                />
              </label>
              <label>
                {t("الشروط", "Terms")}
                <textarea
                  value={l(q.terms)}
                  onChange={(e) => put({ ...q, terms: e.target.value })}
                />
              </label>
              <div className="between top wrap quoteActions">
                <h2>
                  {t("الإجمالي", "Total")} <bdi>{amount}</bdi>
                </h2>
                <div className="actions">
                  <button className="outline">
                    {t("حفظ ومعاينة", "Save & preview")}
                  </button>
                  <button
                    value="send"
                    className="primary"
                    disabled={expired(q)}
                  >
                    <Send />
                    {t("إرسال للبوابة", "Send to portal")}
                  </button>
                </div>
              </div>
            </form>
            <div className="proof">
              <strong className="line">
                <FileText />
                {t("معاينة العميل", "Client preview")}
              </strong>
              {amount !== "—" && q.until ? (
                <Sheet name={d.name} client={d.client} q={q} />
              ) : (
                <p>
                  {t(
                    "أكمل البنود والصلاحية لعرض المعاينة",
                    "Complete all lines and validity to preview",
                  )}
                </p>
              )}
              <button
                className="outline returnEdit"
                onClick={() => toggleLive(false)}
              >
                <PenLine />
                {t("متابعة التحرير", "Continue editing")}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
export function Portal({ d }: { d: Deal }) {
  const v = portal(d),
    [comment, set] = state(""),
    [seen, review] = state(v?.q.v),
    [ask, show] = state<number>();
  if (!v)
    return (
      <>
        <Back />
        <Empty />
      </>
    );
  const { q, tasks } = v,
    won = q.state === "accepted";
  return (
    <div className="narrow">
      <Back
        url={won ? "/projects/" + id : "/quotes/" + id}
        text={t("العودة كمدير", "Return as manager")}
      />
      {won && (
        <section className="box pad">
          <div className="line link">
            <CheckCircle2 />
            {t("تم اعتماد العرض", "Quote approved")}
          </div>
          <h1>{l(v.name)}</h1>
          <Progress tasks={tasks} />
          <ReviewStrip phases={v.phases} guest />
          <ScopeLink d={d} guest />
          {v.balance && <Summary data={v.balance} />}
          <h3>{t("تفاصيل المهام", "Task details")}</h3>
          {tasks.map((a, i) => (
            <div className="task between wrap" key={i}>
              <span>{l(a.title)}</span>
              <small>{date(a.due)}</small>
              <span className={"badge b" + (a.status === 2 ? 3 : 0)}>
                {statuses()[a.status]}
              </span>
            </div>
          ))}
        </section>
      )}
      <QuoteChanges key={q.v} diff={v.comparison} />
      <Sheet {...v} />
      {q.reply && <p>{q.reply}</p>}
      {q.state === "sent" && seen !== q.v && !expired(q) && (
        <div className="notice between wrap" role="status">
          {t("تغيّر العرض في تبويب آخر.", "The quote changed in another tab.")}
          <button
            className="outline"
            onClick={() => {
              review(q.v);
              show(undefined);
              set("");
            }}
          >
            {t("مراجعة الإصدار الحالي", "Review current version")}
          </button>
        </div>
      )}
      {q.state === "sent" && seen === q.v && !expired(q) && (
        <div className="actions sticky">
          <Print />
          <button className="outline" onClick={() => show(q.v)}>
            {t("طلب تعديل", "Request changes")}
          </button>
          <button
            className="primary"
            onClick={() => edit(d, (x, data) => decide(data, x, q.v))}
          >
            <Check />
            {t("اعتماد العرض", "Approve quote")}
          </button>
        </div>
      )}
      {ask === q.v && q.state === "sent" && (
        <Dialog
          title={t("طلب تعديل", "Request changes")}
          close={() => show(undefined)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (await edit(d, (x, data) => decide(data, x, ask, comment)))
                show(undefined);
            }}
          >
            <label>
              {t("التعليق", "Comment")}
              <textarea
                required
                value={comment}
                onChange={(e) => set(e.target.value)}
              />
            </label>
            <button disabled={!comment.trim()} className="primary">
              {t("تأكيد الطلب", "Confirm request")}
            </button>
          </form>
        </Dialog>
      )}
    </div>
  );
}
function duration(n: number) {
  return !en && n === 2 ? "يومان" : n + " " + t("أيام", "days");
}
function kitInfo(index: number) {
  const items = kits[index].items.map((i) => services[i]);
  return {
    items,
    price: items.reduce((sum, a) => sum + a.price, 0),
    days: items.reduce((sum, a) => sum + a.scope.days, 0),
  };
}
function Artwork({ index }: { index: number }) {
  return (
    <svg
      className="art"
      viewBox="0 0 340 214"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
      strokeWidth="1.7"
    >
      <defs>
        <pattern id="pin" width="14" height="14" patternUnits="userSpaceOnUse">
          <circle
            cx="2"
            cy="2"
            r=".9"
            stroke="none"
            fill="currentColor"
            opacity=".24"
          />
        </pattern>
      </defs>
      <rect width="340" height="214" stroke="none" fill="url(#pin)" />
      <g transform="translate(170 105) rotate(-9)">
        <rect
          x="-105"
          y="-58"
          width="220"
          height="144"
          rx="9"
          fill="currentColor"
        />
        <rect x="-111" y="-66" width="220" height="144" rx="9" fill="#fff" />
        <path d="M-111 -42H109" />
        {[-98, -89, -80].map((x) => (
          <circle key={x} cx={x} cy="-54" r="2.3" fill="currentColor" />
        ))}
        {index === 0 ? (
          <>
            <path d="M-92 -18H1M-92 -7H-21" strokeWidth="6" />
            <path d="M-92 9H-10M-92 17H-30" />
            <rect
              x="-92"
              y="34"
              width="41"
              height="15"
              rx="4"
              fill="currentColor"
            />
            <rect
              x="19"
              y="-24"
              width="70"
              height="84"
              fill="#c6ede3"
              stroke="none"
            />
            <path d="M19 60V22L54 -13L89 22V60Z" fill="currentColor" />
            <path d="M37 60V27H72V60" stroke="white" strokeWidth="4" />
            <path d="M-3 37L28 54L12 57L8 73Z" fill="#fff" strokeWidth="3" />
          </>
        ) : index === 1 ? (
          <>
            <circle cx="-45" cy="18" r="41" />
            <path d="M-86 59L-45 -23L-4 59L-45 18Z" fill="currentColor" />
            {[0, 1, 2].map((n) => (
              <rect
                key={n}
                x="21"
                y={-25 + n * 30}
                width="65"
                height="23"
                fill="currentColor"
                opacity={1 - n * 0.3}
              />
            ))}
          </>
        ) : (
          <>
            {[-40, 22, 84].map((x, i) => (
              <g key={i} transform={"translate(" + (x - 42) + " -24)"}>
                <rect
                  width="47"
                  height="83"
                  rx="7"
                  fill={i === 1 ? "currentColor" : "white"}
                />
                <path
                  stroke={i === 1 ? "white" : "currentColor"}
                  d="M8 12H38M8 19H30M8 68H38"
                />
                <circle
                  cx="23"
                  cy="43"
                  r="13"
                  fill={i === 1 ? "white" : "currentColor"}
                />
              </g>
            ))}
          </>
        )}
      </g>
    </svg>
  );
}
export function Catalog() {
  const [index, pick] = state(0),
    [service, switchTab] = state(false),
    [choosing, show] = state(false);
  const list = s.deals.filter((x) => x.stage < 3 && !x.archived && !latest(x));
  const [deal, select] = state(list[0]?.id);
  const k = kits[service ? 0 : index],
    info = kitInfo(service ? 0 : index),
    icons = [Monitor, PenTool, Smartphone];
  const single = services[index];
  return (
    <>
      <div className="heading">
        <div>
          <small className="line">
            <Layers />
            {t("نطاق العمل والأسعار التجريبية", "Demo scope and pricing")}
          </small>
          <h1>{t("كتالوج الخدمات", "Service catalog")}</h1>
        </div>
      </div>
      <div className="catalog">
        <section className="box library">
          <div className="tabs">
            {[t("الباقات", "Packages"), t("الخدمات", "Services")].map(
              (name, i) => (
                <button
                  key={name}
                  aria-label={name}
                  className={service === !!i ? "active" : ""}
                  onClick={() => {
                    pick(0);
                    switchTab(!!i);
                  }}
                >
                  {name} <b>{i ? services.length : kits.length}</b>
                </button>
              ),
            )}
          </div>
          {(service ? services : kits).map((a, i) => {
            const Icon = service ? Layers : icons[i];
            return (
              <button
                key={i}
                aria-pressed={index === i}
                className={"wide " + (index === i ? "selected" : "")}
                onClick={() => {
                  pick(i);
                  if (matchMedia("(max-width:680px)").matches)
                    requestAnimationFrame(() =>
                      document
                        .querySelector(".kit")
                        ?.scrollIntoView({ block: "start" }),
                    );
                }}
              >
                <span className={"mark a" + (i % 3)}>
                  <Icon />
                </span>
                <span className="grow">
                  {l("name" in a ? a.name : a.title)}
                  <small>
                    {"items" in a
                      ? !en && a.items.length === 2
                        ? "مرحلتان"
                        : a.items.length + " " + t("مراحل", "phases")
                      : duration(a.scope.days)}
                  </small>
                </span>
                <bdi>{money("price" in a ? a.price : kitInfo(i).price)}</bdi>
              </button>
            );
          })}
        </section>
        <section className="box kit">
          <div className="featureBand">
            <div>
              <small>
                {service
                  ? t("خدمة مستقلة", "Single service")
                  : t("باقة متكاملة", "Service package")}{" "}
                · <bdi dir="ltr">FD-0{index + 1}</bdi>
              </small>
              <h2>{l(service ? single.title : k.name)}</h2>
              <p>{l(service ? single.scope.output : k.description)}</p>
              <div className="line">
                <strong>
                  <bdi>{money(service ? single.price : info.price)}</bdi>
                </strong>
                <span>·</span>
                <span>
                  {duration(service ? single.scope.days : info.days)}{" "}
                  {t("تقريبًا", "estimated")}
                </span>
              </div>
              {!actor && (
                <button
                  className="primary launch"
                  onClick={() => {
                    select(list[0]?.id);
                    show(true);
                  }}
                >
                  <Plus />
                  {t("إنشاء عرض من الاختيار", "Create quote from selection")}
                </button>
              )}
            </div>
            <Artwork index={service ? [0, 0, 0, 1, 1, 2, 2][index] : index} />
          </div>
          <div className="pad">
            <h2>{t("خطة التنفيذ", "Delivery plan")}</h2>
            {(service ? [single] : info.items).map((a, i) => (
              <div key={i} className="phaseRow">
                <b className="ordinal">{i + 1}</b>
                <div>
                  <strong>{l(a.title)}</strong>
                  <small>{l(a.scope.output)}</small>
                  <div className="stepLabels">
                    {a.scope.steps.map((step, j) => (
                      <span className="line" key={j}>
                        <Check />
                        {l(step)}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <bdi>{money(a.price)}</bdi>
                  <small>{duration(a.scope.days)}</small>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
      {choosing && (
        <Dialog
          title={t("اختر فرصة للعرض", "Choose an opportunity")}
          close={() => show(false)}
        >
          {list.length ? (
            <>
              <label>
                {t("فرصة بلا عرض سابق", "Opportunity without a quote")}
                <select value={deal} onChange={(e) => select(+e.target.value)}>
                  {list.map((a) => (
                    <option key={a.id} value={a.id}>
                      {l(a.name)} · {l(clients[a.client])}
                    </option>
                  ))}
                </select>
              </label>
              <p>
                {t(
                  "لإضافة خدمة إلى مسودة موجودة، افتح الكتالوج من محرّر العرض.",
                  "For existing drafts, use the catalog in the quote editor.",
                )}
              </p>
              <button
                className="primary"
                disabled={!list.some((a) => a.id === deal)}
                onClick={() =>
                  go(
                    "/quotes/" +
                      deal +
                      "?" +
                      (service ? "service" : "kit") +
                      "=" +
                      index,
                  )
                }
              >
                {t("فتح المحرر", "Open editor")}
              </button>
            </>
          ) : (
            <>
              <p>
                {t(
                  "كل الفرص لها عروض. أضف فرصة أو افتح مسودة.",
                  "All opportunities have quotes. Add a deal or open a draft.",
                )}
              </p>
              <button className="primary" onClick={() => go("/pipeline")}>
                {t("الفرص", "Pipeline")}
              </button>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
function CatalogPicker({
  q,
  close,
  apply,
}: {
  q: Quote;
  close: () => void;
  apply: (a: Quote) => void;
}) {
  const [single, set] = state(false);
  return (
    <Dialog
      title={t("اختيار من الكتالوج", "Choose from catalog")}
      close={close}
    >
      <div className="tabs">
        <button
          type="button"
          className={single ? "" : "active"}
          onClick={() => set(false)}
        >
          {t("الباقات", "Packages")}
        </button>
        <button
          type="button"
          className={single ? "active" : ""}
          onClick={() => set(true)}
        >
          {t("الخدمات", "Services")}
        </button>
      </div>
      <p>
        {single
          ? t("أضف بندًا ومرحلة إلى العرض الحالي.", "Append an item and phase.")
          : t(
              "اختيار باقة يستبدل البنود الحالية ويلغي الخصم. لا تتغير النسخة المحفوظة قبل الحفظ.",
              "Choosing a package replaces lines and resets the discount. Nothing is committed until saved.",
            )}
      </p>
      {(single ? services : kits).map((a, i) => (
        <button
          className="wide"
          type="button"
          disabled={single && q.lines.length >= 50}
          key={i}
          onClick={() => apply(insert(q, single ? "service" : "kit", i))}
        >
          <Plus />
          {l("name" in a ? a.name : a.title)}
          <bdi>{money("price" in a ? a.price : kitInfo(i).price)}</bdi>
        </button>
      ))}
    </Dialog>
  );
}
function ScopePreview({ q }: { q: Quote }) {
  const phases = milestones(q, []);
  return phases.length ? (
    <section className="scope">
      <strong>{q.bundle ? l(q.bundle) : t("المخرجات", "Deliverables")}</strong>
      {phases.map((a, i) => (
        <div className="line" key={i}>
          <span className="ordinal">{i + 1}</span>
          {l(a.output)} · {duration(a.days)}
        </div>
      ))}
    </section>
  ) : null;
}
function QuoteChanges({ diff }: { diff?: QuoteComparison }) {
  const [open, toggle] = state(false),
    [financial, filter] = state(false);
  if (!diff) return null;
  const { before, after, net, lines, fields, items, discount100, rounding100 } =
    diff;
  const signed = (n: number) =>
    (n > 0 ? "+" : n < 0 ? "−" : "") + money(Math.abs(n));
  const decimal = (n: number) =>
    (n > 0 ? "+" : n < 0 ? "−" : "") +
    new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 }).format(
      Math.abs(n) / 100,
    );
  const headings = {
    off: t("الخصم", "Discount"),
    note: t("ملاحظات للعميل", "Client notes"),
    until: t("الصلاحية", "Valid until"),
    terms: t("الشروط", "Terms"),
    bundle: t("الباقة", "Package"),
    outputs: t("المخرجات", "Deliverables"),
  };
  const value = (q: typeof before, key: (typeof fields)[number]) => {
    switch (key) {
      case "off":
        return q.off + "%";
      case "until":
        return date(q.until) + " " + q.until.slice(0, 4);
      case "terms":
        return l(q.terms) || "—";
      case "note":
        return q.note || "—";
      case "bundle":
        return q.bundle ? l(q.bundle) : "—";
      case "outputs":
        return (
          q.outputs
            .map((s) => l(s.output) + " · " + duration(s.days))
            .join("\n") || "—"
        );
    }
  };
  const item = (a: (typeof lines)[number]["before"]) =>
    a ? (
      <>
        <strong>{l(a.title)}</strong>
        <small>
          <bdi dir="ltr">
            {a.qty / 100} × <bdi>{money(a.price)}</bdi>
          </bdi>
        </small>
      </>
    ) : (
      "—"
    );
  const head = [t("السابق", "Previous"), t("الحالي", "Current")];
  const rows = financial ? lines.filter((x) => x.delta !== 0) : lines;
  const attrs = financial ? fields.filter((x) => x === "off") : fields;
  return (
    <section className="quoteChanges">
      <button
        className="diffSwitch"
        aria-expanded={open}
        aria-controls={open ? "quoteComparison" : undefined}
        onClick={() => toggle(!open)}
      >
        <GitCompareArrows />
        <span>
          <strong>{t("ما الذي تغيّر؟", "What changed?")}</strong>
          <small>
            {t("الإصدار ", "Version ")}
            {before.v} {t("مقابل ", "vs ")}
            {after.v} · {t("التغييرات ", "Changes ")}
            {lines.length + fields.length}
          </small>
        </span>
        <bdi dir="ltr">{signed(net)}</bdi>
        <ChevronDown />
      </button>
      {open && (
        <div id="quoteComparison">
          <div className="diffTotals">
            {[before, after].map((q) => (
              <div key={q.v}>
                <small>
                  {t("إجمالي الإصدار ", "Version ")}
                  {q.v}
                  {t("", " total")}
                </small>
                <strong>
                  <bdi>{money(q.amount)}</bdi>
                </strong>
              </div>
            ))}
            <div>
              <small>{t("الفرق بالهللة", "Change in halalas")}</small>
              <strong dir="ltr">{decimal(net * 100)}</strong>
            </div>
          </div>
          <details className="diffMath">
            <summary>
              {t("كيف حُسب الفرق؟", "How is the change calculated?")}
            </summary>
            <small>
              {t(
                "بالهللة، بعد تقريب مبلغ كل بند. يظهر أثر الخصم قبل تقريب الإجمالي.",
                "In halalas, after rounding each item. Discount effect precedes final rounding.",
              )}
            </small>
            {[
              [t("فرق البنود", "Items"), items * 100],
              [t("أثر الخصم", "Discount effect"), discount100],
              [t("أثر تقريب الإجمالي", "Final rounding"), rounding100],
              [t("فرق الإجمالي", "Total change"), net * 100],
            ].map(([title, n]) => (
              <div key={title} className="between">
                <span>{title}</span>
                <bdi dir="ltr">{decimal(Number(n))}</bdi>
              </div>
            ))}
          </details>
          <label className="diffFilter">
            <input
              type="checkbox"
              checked={financial}
              onChange={(e) => filter(e.target.checked)}
            />
            {t("مبالغ البنود والخصم فقط", "Item amounts and discount only")}
          </label>
          {!rows.length && !attrs.length && (
            <p className="empty">
              {financial
                ? t("لا فروق لهذا المرشح", "No matching changes")
                : t("لا تغييرات في محتوى العرض", "No changes to quote content")}
            </p>
          )}
          <div className="diffRows">
            {rows.map(({ before: a, after: b, delta }, i) => (
              <div key={i} className="diffRow">
                <div>
                  <b>
                    {!a
                      ? t("إضافة", "Added")
                      : !b
                        ? t("حذف", "Removed")
                        : t("تعديل", "Edited")}
                  </b>
                  <bdi dir="ltr">{signed(delta)}</bdi>
                </div>
                {[a, b].map((v, k) => (
                  <div key={k}>
                    <small className="diffKey">{head[k]}</small>
                    {item(v)}
                  </div>
                ))}
              </div>
            ))}
            {attrs.map((key) => (
              <div key={key} className="diffRow">
                <div>
                  <b>{headings[key]}</b>
                </div>
                {[before, after].map((q, i) => (
                  <div key={i}>
                    <small className="diffKey">{head[i]}</small>
                    <bdi dir="auto">{value(q, key)}</bdi>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <div className="line wrap diffFoot">
            <small>
              {t(
                "الكمية × سعر الوحدة · فروق البنود قبل الخصم",
                "Quantity × unit price · Item changes before discount",
              )}
            </small>
            <button
              className="link"
              onClick={(e) => {
                const sheet = e.currentTarget
                  .closest(".narrow")
                  ?.querySelector<HTMLElement>(".sheet");
                sheet?.focus({ preventScroll: true });
                sheet?.scrollIntoView({ block: "start" });
              }}
            >
              <FileText />
              {t("انتقل للعرض", "Go to quote")}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
