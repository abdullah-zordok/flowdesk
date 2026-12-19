import {
  s,
  id,
  Back,
  t,
  Empty,
  go,
  Mark,
  l,
  money,
  Summary,
  PortalButton,
  date,
  Dialog,
  change,
  Print,
  en,
  refresh,
} from "./ui.tsx";
import {
  isCurrentContract,
  parseBand,
  type AgingFilter,
  aging,
} from "./aging.ts";
import {
  balance,
  clients,
  type Deal,
  day,
  parseMoney,
  validRef,
  accountAction,
} from "./domain.ts";
import {
  Wallet,
  ChartNoAxesCombined,
  FolderKanban,
  Plus,
  CalendarDays,
  Receipt,
  Undo2,
  ChevronRight,
  ChevronLeft,
  Clock3,
  CheckCircle2,
  ChevronDown,
} from "lucide-react";
import React, { useState as state, useRef, useEffect } from "react";

export function Billing() {
  const params = new URLSearchParams(location.search);
  const filter = ["1", "2"].includes(params.get("filter") ?? "")
    ? Number(params.get("filter"))
    : 0;
  const rows = s.deals.filter(isCurrentContract);
  if (params.has("age")) {
    const band = parseBand(params.get("age"));
    const who = params.get("client");
    const client =
      who !== null && /^[0-3]$/.test(who) ? Number(who) : undefined;
    if (id) {
      const deal = rows.find((x) => x.id === id);
      return (
        <div className="narrow ageLedger">
          <Back
            text={t("العودة لأعمار المستحقات", "Back to aging")}
            url={ageUrl(
              filter,
              band,
              client,
              undefined,
              params.get("expanded") === "1",
            )}
          />
          {deal ? <AccountPanel d={deal} key={deal.id} /> : <Empty />}
        </div>
      );
    }
    return <AgeReview filter={filter} band={band} client={client} />;
  }
  const visible = rows.filter((d) => {
    const b = balance(d);
    return [true, b.late, b.remaining === 0][filter];
  });
  const current = visible.find((d) => d.id === id) || (!id ? visible[0] : null);
  return (
    <>
      <div className="heading">
        <div>
          <small className="line">
            <Wallet />
            {t("سجل تجريبي بلا تحويلات مالية", "Demo ledger · no money moves")}
          </small>
          <h1>{t("المستحقات", "Receivables")}</h1>
        </div>
        <button
          className="primary agingLink"
          onClick={() => go(ageUrl(filter, "late"))}
        >
          <ChartNoAxesCombined />
          {t("أعمار المستحقات", "Receivables aging")}
        </button>
      </div>
      <div className="ledger">
        <section className="box ledgerList">
          <div className="tabs">
            {[
              t("الكل", "All"),
              t("متأخر", "Overdue"),
              t("مسدّد", "Settled"),
            ].map((n, i) => (
              <button
                className={filter === i ? "active" : ""}
                aria-pressed={filter === i}
                key={n}
                onClick={() => go("/billing?filter=" + i)}
              >
                {n}
              </button>
            ))}
          </div>
          {!visible.length && <Empty />}
          {visible.map((d) => (
            <button
              key={d.id}
              className={"wide " + (d === current ? "selected" : "")}
              aria-pressed={d === current}
              onClick={() => go("/billing/" + d.id + "?filter=" + filter)}
            >
              <Mark i={d.client} />
              <div className="grow">
                {l(d.name)}
                <small>{l(clients[d.client])}</small>
              </div>
              <div>
                <bdi>{money(balance(d).remaining)}</bdi>
                <small>
                  {balance(d).late
                    ? t("فات الموعد", "Overdue")
                    : balance(d).remaining
                      ? t("متبقي", "Remaining")
                      : t("مسدّد", "Settled")}
                </small>
              </div>
            </button>
          ))}
        </section>
        {current ? <AccountPanel d={current} key={current.id} /> : <Empty />}
      </div>
    </>
  );
}
function AccountPanel({ d }: { d: Deal }) {
  const a = d.account,
    b = balance(d);
  const [mode, show] = state(""),
    [ref, reference] = state(""),
    [amount, enter] = state(""),
    [reason, explain] = state(""),
    [due, schedule] = state(a?.due || day(14)),
    [rev, expected] = state(-1),
    [problem, fail] = state(false);
  function start(kind: string, r = "") {
    reference(r);
    enter("");
    explain("");
    schedule(a?.due || day(14));
    expected(a?.revision ?? -1);
    fail(false);
    show(kind);
  }
  const norm = ref.trim().toUpperCase(),
    sum = parseMoney(amount);
  const bad =
    problem || rev !== (a?.revision ?? -1)
      ? t(
          "تغيّر السجل أو تعذّر الحفظ. أغلق النافذة وأعد المحاولة.",
          "Record changed or could not save. Reopen to retry.",
        )
      : mode === "post"
        ? a?.entries.some((x) => x.ref === norm)
          ? t("المرجع مستخدم بالفعل", "Reference already used")
          : ref && !validRef(norm)
            ? t(
                "استخدم 3 إلى 32 حرفًا إنجليزيًا أو رقمًا أو شرطة",
                "Use 3–32 Latin letters, numbers or hyphens",
              )
            : amount && !sum
              ? t(
                  "أدخل مبلغًا موجبًا بمنزلتين عشريتين كحد أقصى",
                  "Enter a positive amount with up to two decimals",
                )
              : sum > b.remaining
                ? t("المبلغ يتجاوز الرصيد المتبقي", "Amount exceeds balance")
                : ""
        : "";
  return (
    <section className="box pad ledgerPanel">
      <div className="between wrap">
        <div>
          <h2>{l(d.name)}</h2>
          <small>
            {l(clients[d.client])} · <bdi>Q-{d.id}</bdi>
          </small>
        </div>
        <button className="link" onClick={() => go("/projects/" + d.id)}>
          <FolderKanban />
          {t("فتح المشروع", "Open project")}
        </button>
      </div>
      <Summary data={b} />
      <div className="actions">
        {b.remaining > 0 && (
          <>
            {a && (
              <button className="primary" onClick={() => start("post")}>
                <Plus />
                {t("تسجيل دفعة", "Record payment")}
              </button>
            )}
            <button className="outline" onClick={() => start("due")}>
              <CalendarDays />
              {a
                ? t("تعديل الموعد", "Change due date")
                : t("تحديد الموعد", "Set due date")}
            </button>
          </>
        )}
        <PortalButton d={d} />
      </div>
      <h3>{t("حركة الحساب", "Ledger entries")}</h3>
      {!a?.entries.length && (
        <p>{t("لا توجد دفعات مسجلة", "No payments recorded")}</p>
      )}
      {a?.entries.map((x, i) => (
        <div className="entry" key={x.ref}>
          <div className="between wrap">
            <div className="paymentMeta">
              <strong>
                <bdi>{money(x.amount)}</bdi>
              </strong>
              <small>{date(day(0, x.time), true)}</small>
              <bdi dir="ltr">{x.ref}</bdi>
            </div>
            <div className="actions">
              <button
                className="link"
                onClick={() =>
                  go(
                    "/receipt/" +
                      d.id +
                      "?entry=" +
                      (i + 1) +
                      (location.search.includes("age=") ||
                      location.search.includes("filter=")
                        ? "&" + location.search.slice(1)
                        : ""),
                  )
                }
              >
                <Receipt />
                {t("الإيصال", "Receipt")}
              </button>
              {!x.voided && (
                <button className="red" onClick={() => start("void", x.ref)}>
                  <Undo2 />
                  {t("عكس القيد", "Reverse")}
                </button>
              )}
            </div>
          </div>
          {x.voided && (
            <p className="red">
              {t("عُكس القيد", "Reversed")} ·{" "}
              {date(day(0, x.voided.time), true)} · {x.voided.reason}
            </p>
          )}
        </div>
      ))}
      {mode && (
        <Dialog
          title={
            mode === "post"
              ? t("تسجيل دفعة تجريبية", "Record demo payment")
              : mode === "due"
                ? t("تاريخ الاستحقاق", "Due date")
                : t("عكس القيد", "Reverse entry")
          }
          close={() => show("")}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (bad) return;
              if (
                await change((data) =>
                  accountAction(
                    data,
                    d.id,
                    rev,
                    mode === "post"
                      ? { kind: "post", ref, amount: sum }
                      : mode === "due"
                        ? { kind: "due", date: due }
                        : { kind: "void", ref, reason },
                  ),
                )
              )
                show("");
              else fail(true);
            }}
          >
            <p>
              {t(
                "محاكاة فقط، لا تُدخل بيانات مالية حقيقية.",
                "Simulation only. Do not enter real financial data.",
              )}
            </p>
            {mode === "post" ? (
              <>
                <div className="between wrap paymentCurrent">
                  <span>{t("المتبقي", "Remaining")}</span>
                  <bdi>{money(b.remaining)}</bdi>
                </div>
                <label>
                  {t("المبلغ بالريال", "Amount in SAR")}
                  <input
                    required
                    dir="ltr"
                    inputMode="decimal"
                    value={amount}
                    onChange={(e) => enter(e.target.value)}
                  />
                </label>
                <label>
                  {t("مرجع تجريبي فريد", "Unique demo reference")}
                  <input
                    required
                    dir="ltr"
                    placeholder="DEMO-001"
                    maxLength={32}
                    value={ref}
                    onChange={(e) => reference(e.target.value)}
                  />
                </label>
                {sum > 0 && !bad && (
                  <p className="between wrap paymentResult">
                    <span>{t("المتبقي بعد التسجيل", "New balance")}</span>
                    <bdi>{money(b.remaining - sum)}</bdi>
                  </p>
                )}
              </>
            ) : mode === "due" ? (
              <label>
                {t("التاريخ", "Date")}
                <input
                  type="date"
                  required
                  value={due}
                  onChange={(e) => schedule(e.target.value)}
                />
              </label>
            ) : (
              <>
                <bdi>{ref}</bdi>
                <label>
                  {t("سبب العكس الداخلي", "Internal reversal reason")}
                  <textarea
                    value={reason}
                    maxLength={180}
                    required
                    onChange={(e) => explain(e.target.value)}
                  />
                </label>
              </>
            )}
            {bad && (
              <p role="alert" className="red">
                {bad}
              </p>
            )}
            <button
              className="primary"
              disabled={
                !!bad ||
                (mode === "post"
                  ? !sum || !validRef(norm)
                  : mode === "due"
                    ? !due || due === a?.due
                    : !reason.trim())
              }
            >
              {t("تأكيد التسجيل", "Confirm entry")}
            </button>
          </form>
        </Dialog>
      )}
    </section>
  );
}
export function ReceiptPage({ d }: { d: Deal }) {
  const n = Number(new URLSearchParams(location.search).get("entry")),
    x = d.account?.entries[n - 1];
  return (
    <div className="narrow">
      <Back
        text={t("المستحقات", "Receivables")}
        url={"/billing/" + d.id + receiptAgingContext()}
      />
      {x ? (
        <>
          <article className="sheet box pad" tabIndex={-1}>
            <div className="between wrap">
              <bdi>
                <img className="paperMark" src="/brand/mark.svg" alt="" />{" "}
                FlowDesk · R-{d.id}-{n}
              </bdi>
              <span className="badge b1">
                {t("محاكاة محلية", "Local simulation")}
              </span>
            </div>
            <h1>{t("إيصال تجريبي", "Demo receipt")}</h1>
            {x.voided && (
              <h2 className="red">{t("قيد معكوس", "Reversed entry")}</h2>
            )}
            <p>
              {l(clients[d.client])} · {l(d.name)}
            </p>
            <p>{date(day(0, x.time), true)}</p>
            <h2 className="receiptAmount">
              <bdi>{money(x.amount)}</bdi>
            </h2>
            <p>
              {t(
                "مثال توضيحي فقط. لا يثبت دفعًا أو تحويلًا ماليًا.",
                "Illustrative only. This is not evidence of payment or transfer.",
              )}
            </p>
          </article>
          <div className="sticky actions">
            <Print />
          </div>
        </>
      ) : (
        <Empty />
      )}
    </div>
  );
}
function ageUrl(
  filter: number,
  band: AgingFilter,
  client?: number,
  deal?: number,
  expanded = false,
) {
  return (
    "/billing" +
    (deal ? "/" + deal : "") +
    "?filter=" +
    filter +
    "&age=" +
    band +
    (client === undefined ? "" : "&client=" + client) +
    (expanded ? "&expanded=1" : "")
  );
}
function receiptAgingContext() {
  const params = new URLSearchParams(location.search);
  if (!params.has("age") && !params.has("filter")) return "";
  params.delete("entry");
  return "?" + params;
}
function AgeReview({
  filter,
  band,
  client,
}: {
  filter: number;
  band: AgingFilter;
  client?: number;
}) {
  const data = aging(s.deals, band);
  const expanded = new URLSearchParams(location.search).get("expanded") === "1";
  const whole =
    client === undefined || band === "all"
      ? undefined
      : aging(s.deals, "all", data.today).customers.find(
          (g) => g.client === client,
        );
  const more =
    whole?.items.filter(
      (x) =>
        !data.customers
          .find((g) => g.client === client)
          ?.items.some((y) => x.id === y.id),
    ) ?? [];
  function linkToLedger(x: (typeof more)[number]) {
    return (
      <button
        key={x.id}
        data-aged-contract={x.id}
        onClick={() => go(ageUrl(filter, band, x.client, x.id, expanded))}
      >
        <span>
          {l(x.name)}
          <small>
            <bdi>Q-{x.id}</bdi> ·{" "}
            {x.due ? date(x.due) + " " + x.due.slice(0, 4) : titles.unset}
          </small>
        </span>
        <bdi>{money(x.amount)}</bdi>
        {en ? <ChevronRight /> : <ChevronLeft />}
      </button>
    );
  }
  const titles: Record<AgingFilter, string> = {
    all: t("كل الأرصدة", "All balances"),
    late: t("إجمالي المتأخر", "All overdue"),
    old: t("31 يومًا فأكثر", "31+ days overdue"),
    mid: t("من 8 إلى 30 يومًا", "8–30 days overdue"),
    recent: t("من يوم إلى 7 أيام", "1–7 days overdue"),
    today: t("يحل اليوم", "Due today"),
    future: t("لم يحن موعده", "Not yet due"),
    unset: t("دون موعد", "No due date"),
  };
  const heading = useRef<HTMLHeadingElement>(null);
  const active = useRef<HTMLButtonElement>(null);
  const summary = useRef<HTMLHeadingElement>(null);
  const small = () => window.matchMedia("(max-width:820px)").matches;
  const selectBand = (key: AgingFilter) => {
    go(ageUrl(filter, key));
    requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>(".agingCustomers h2");
      if (small() && target) {
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: "start" });
      } else
        document
          .querySelector<HTMLElement>('[data-band="' + key + '"]')
          ?.focus({ preventScroll: true });
    });
  };
  const toggle = (who: number) => {
    history.pushState(
      {},
      "",
      ageUrl(filter, band, client === who ? undefined : who),
    );
    refresh();
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLElement>('[data-client-age="' + who + '"]')
        ?.focus({ preventScroll: true }),
    );
  };
  useEffect(() => {
    if (client !== undefined) {
      const target = active.current ?? heading.current;
      target?.focus({ preventScroll: true });
      if (small()) target?.scrollIntoView({ block: "start" });
    }
  }, [client]);
  const contracts = (n: number) => t("العقود ", "Contracts ") + n;
  const customers = (n: number) => t("العملاء ", "Clients ") + n;
  const pct = (n: number) =>
    data.all.amount ? Math.round((n * 100) / data.all.amount) : 0;
  return (
    <section className="aging">
      <Back
        text={t("المستحقات", "Receivables")}
        url={"/billing?filter=" + filter}
      />
      <div className="between wrap ageTitle">
        <h1 tabIndex={-1} ref={summary}>
          {t("أعمار المستحقات", "Receivables aging")}
        </h1>
        <small className="line">
          <CalendarDays />
          {date(data.today, true)} · {t("الرياض", "Riyadh")}
        </small>
      </div>
      <div className="ageOverview">
        {(["all", "late"] as const).map((key) => (
          <button
            key={key}
            data-band={key}
            aria-pressed={band === key}
            onClick={() => selectBand(key)}
          >
            <span>
              {key === "all" ? <Wallet /> : <Clock3 />}
              {titles[key]}
            </span>
            <bdi>{money(data[key].amount)}</bdi>
            <small>
              {contracts(data[key].count)} · {customers(data[key].clients)}
            </small>
          </button>
        ))}
      </div>
      <div className="ageLayout">
        <section className="box ageDistribution">
          <div className="between">
            <h2>{t("توزيع الرصيد", "Balance by age")}</h2>
            <small>{t("المتبقي فقط", "Outstanding only")}</small>
          </div>
          {data.segments.map((x) => (
            <button
              key={x.key}
              data-band={x.key}
              aria-pressed={band === x.key}
              data-amount={x.amount}
              onClick={() => selectBand(x.key)}
            >
              <span>{titles[x.key]}</span>
              <bdi>{money(x.amount)}</bdi>
              <span className="ageTrack">
                <i
                  style={{
                    width:
                      (x.amount
                        ? Math.max(0.6, (x.amount / data.all.amount) * 100)
                        : 0) + "%",
                  }}
                />
              </span>
              <small>
                {contracts(x.count)} ·{" "}
                <bdi>
                  {x.amount && pct(x.amount) === 0 ? "<1" : pct(x.amount)}%
                </bdi>
              </small>
            </button>
          ))}
        </section>
        <section className="box agingCustomers">
          <div className="ageListTop">
            <div className="between wrap">
              <h2 tabIndex={-1} ref={heading}>
                {titles[band]}
              </h2>
              <button
                className="link ageUp"
                onClick={() => {
                  summary.current?.focus();
                  summary.current?.scrollIntoView({ block: "start" });
                }}
              >
                {t("التوزيع", "Distribution")}
              </button>
            </div>
            <div aria-live="polite" className="between wrap">
              <small>
                {customers(data.selection.clients)} ·{" "}
                {contracts(data.selection.count)}
              </small>
              <bdi data-selected-amount={data.selection.amount}>
                {money(data.selection.amount)}
              </bdi>
            </div>
          </div>
          {client !== undefined &&
            !data.customers.some((g) => g.client === client) && (
              <p className="ageNotice" role="status">
                {t(
                  "لا رصيد لهذا العميل ضمن الاختيار الحالي.",
                  "This client has no balance in this selection.",
                )}
              </p>
            )}
          {!data.customers.length ? (
            <div className="ageBlank">
              <CheckCircle2 />
              <p>
                {!data.all.count
                  ? t("لا أرصدة متبقية", "No outstanding balances")
                  : t("لا أرصدة في هذه الشريحة", "No balances in this band")}
              </p>
              {!!data.all.count && (
                <button className="outline" onClick={() => selectBand("all")}>
                  {t("عرض كل الأرصدة", "View all balances")}
                </button>
              )}
            </div>
          ) : (
            <>
              <small className="ageHint">
                {t(
                  "من الأعلى رصيدًا · اختر عميلًا لفتح عقوده",
                  "Highest balance first · Select a client for contracts",
                )}
              </small>
              {data.customers.map((g) => (
                <div key={g.client} className="ageGroup">
                  <button
                    className="ageClient"
                    data-client-age={g.client}
                    ref={client === g.client ? active : undefined}
                    aria-expanded={client === g.client}
                    onClick={() => toggle(g.client)}
                  >
                    <Mark i={g.client} />
                    <span>
                      <strong>{l(clients[g.client])}</strong>
                      <small>
                        {contracts(g.count)}
                        {g.oldest && g.oldest > 0
                          ? " · " +
                            t(
                              "أقدم تأخر " + g.oldest + " يوم",
                              "Oldest " +
                                g.oldest +
                                (g.oldest === 1 ? " day" : " days"),
                            )
                          : ""}
                      </small>
                    </span>
                    <bdi>{money(g.amount)}</bdi>
                    <ChevronDown />
                  </button>
                  {client === g.client && (
                    <div className="ageContracts">
                      {g.items.map(linkToLedger)}
                      {!!more.length && whole && (
                        <>
                          <button
                            className="link ageAll"
                            aria-expanded={expanded}
                            onClick={() =>
                              go(
                                ageUrl(
                                  filter,
                                  band,
                                  g.client,
                                  undefined,
                                  !expanded,
                                ),
                              )
                            }
                          >
                            {expanded
                              ? t("الشريحة المحددة فقط", "Selected band only")
                              : t(
                                  "كل أرصدة العميل",
                                  "All balances for this client",
                                )}
                          </button>
                          {expanded && (
                            <>
                              <div className="ageExtra">
                                <div className="between wrap">
                                  <b>
                                    {t(
                                      "رصيد العميل الكلي",
                                      "Total client balance",
                                    )}
                                  </b>
                                  <bdi>{money(whole.amount)}</bdi>
                                </div>
                                <small>
                                  {t(
                                    "عقود خارج الشريحة",
                                    "Contracts outside this selection",
                                  )}
                                </small>
                              </div>
                              {more.map(linkToLedger)}
                            </>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </>
          )}
        </section>
      </div>
      <small className="ageFoot">
        {t(
          "عقود نشطة بأرصدة متبقية · بيانات تجريبية محلية دون إرسال تذكيرات",
          "Active contracts with outstanding balances · Local demo, no reminders sent",
        )}
      </small>
    </section>
  );
}
