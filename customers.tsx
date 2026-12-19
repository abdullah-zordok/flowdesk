import {
  type Deal,
  make,
  transition,
  log,
  latest,
  clients,
  people,
  contacts,
} from "./domain.ts";
import { useState as state, useRef, useEffect, useLayoutEffect } from "react";
import {
  Dialog,
  t,
  change,
  find,
  l,
  Options,
  stages,
  Mark,
  Badge,
  actor,
  go,
  Events,
  s,
  Empty,
  locale,
  Filter,
} from "./ui.tsx";
import { X, CircleAlert } from "lucide-react";
import { syncCloud } from "./workspaceCloud.ts";
function useNoteViewport(client: number, role: number) {
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const textarea = field.current;
    const form = textarea?.form;
    if (!textarea || !form) return;
    const viewport = window.visualViewport;
    let frame = 0;
    function reveal() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!form || !textarea || document.activeElement !== textarea) return;
        const top = (viewport?.offsetTop ?? 0) + 12;
        const height = (viewport?.height ?? window.innerHeight) - 24;
        const box = form.getBoundingClientRect();
        const target =
          box.height <= height ? box : textarea.getBoundingClientRect();
        const delta =
          target.top < top
            ? target.top - top
            : Math.min(
                target.top - top,
                Math.max(0, target.bottom - top - height),
              );
        if (Math.abs(delta) > 1)
          window.scrollBy({ top: delta, behavior: "instant" });
      });
    }
    const observer = new ResizeObserver(reveal);
    observer.observe(form);
    textarea.addEventListener("focus", reveal);
    viewport?.addEventListener("resize", reveal);
    window.addEventListener("resize", reveal);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      textarea.removeEventListener("focus", reveal);
      viewport?.removeEventListener("resize", reveal);
      window.removeEventListener("resize", reveal);
    };
  }, [client, role]);
  return field;
}
export function Clients() {
  useLayoutEffect(() => syncCloud(!actor), [actor]);
  const [query, set] = state(""),
    [owner, assign] = state(-1),
    [sort, toggle] = state(false),
    [drafts, setDrafts] = state<Record<number, string>>({}),
    [feedback, setFeedback] = state<
      Record<number, "saving" | "saved" | "error" | "">
    >({}),
    [c, pick] = state<number>(() => {
      const saved = window.history.state?.client;
      return Number.isInteger(saved) && clients[saved] ? saved : 0;
    });
  const noteField = useNoteViewport(c, actor);
  const profileTitle = useRef<HTMLHeadingElement>(null);
  const note = drafts[c] ?? "";
  const busy = feedback[c] === "saving";
  const locks = useRef(new Set<number>());
  function write(value: string) {
    setDrafts((current) => ({ ...current, [c]: value }));
    setFeedback((current) => ({ ...current, [c]: "" }));
  }
  const search = query.trim().toLowerCase();
  const filtered = query !== "" || owner !== -1;
  const list = clients
    .map((x, i) => ({ name: l(x), i }))
    .filter(
      ({ name, i }) =>
        [clients[i], contacts[i]]
          .flat()
          .join(" ")
          .toLowerCase()
          .includes(search) &&
        (owner < 0 || s.deals.some((a) => a.client === i && a.owner === owner)),
    );
  if (sort) list.sort((a, b) => a.name.localeCompare(b.name, locale()));
  const deals = s.deals.filter((x) => x.client === c);
  return (
    <>
      <div className="between clientsTitle">
        <h1>{t("العملاء", "Clients")}</h1>
        <div id="clientCloud" />
      </div>
      <div className="between wrap clientTools">
        <Filter {...{ query, set, owner, assign }} />
        <div className="actions">
          {filtered && (
            <button
              className="clearClients link"
              onClick={() => {
                set("");
                assign(-1);
                document
                  .querySelector<HTMLInputElement>(".clientTools input")
                  ?.focus();
              }}
            >
              <X />
              {t("مسح الفلاتر", "Clear filters")}
            </button>
          )}
          <button aria-pressed={sort} onClick={() => toggle(!sort)}>
            {sort
              ? t("حسب الإضافة", "By creation")
              : t("ترتيب أبجدي", "Alphabetical")}
          </button>
        </div>
      </div>
      <div className="columns directory">
        <section className="box pad">
          {!list.length && <Empty />}
          {list.map(({ name, i }) => (
            <button
              className={"wide " + (c === i ? "selected" : "")}
              key={i}
              aria-pressed={c === i}
              aria-controls="clientProfile"
              onClick={(event) => {
                pick(i);
                if (event.detail === 0) {
                  requestAnimationFrame(() => profileTitle.current?.focus());
                }
                window.history.replaceState(
                  { ...window.history.state, client: i },
                  "",
                );
              }}
            >
              <Mark i={i} />
              <span className="clientIdentity">
                <strong>{name}</strong>
                <small>{l(contacts[i])}</small>
              </span>
            </button>
          ))}
        </section>
        <section
          id="clientProfile"
          className="box pad clientProfile"
          aria-label={l(clients[c])}
        >
          {!list.some((a) => a.i === c) && (
            <div className="outsideResults line" role="status">
              <CircleAlert />
              {t(
                "الملف المفتوح خارج نتائج البحث",
                "Open profile outside results",
              )}{" "}
              · {l(clients[c])}
            </div>
          )}
          <div className="between wrap">
            <div className="line">
              <Mark i={c} />
              <div>
                <h2 ref={profileTitle} tabIndex={-1}>
                  {l(clients[c])}
                </h2>
                <small>{l(contacts[c])}</small>
              </div>
            </div>
            <a
              download="brief.txt"
              href={
                "data:text/plain;charset=utf-8," +
                encodeURIComponent(
                  l(clients[c]) +
                    " · " +
                    t("ملخص تجريبي", "Demo brief") +
                    "\n" +
                    deals.map((a) => l(a.name)).join("\n"),
                )
              }
            >
              {t("تنزيل ملخص تجريبي", "Download demo brief")}
            </a>
          </div>
          <div className="profileBody">
            <div>
              <h3>{t("الفرص", "Opportunities")}</h3>
              {deals.map((a) => (
                <button
                  className="wide"
                  key={a.id}
                  onClick={() => go("/pipeline/" + a.id)}
                >
                  <Badge d={a} />
                  <span>{l(a.name)}</span>
                </button>
              ))}
            </div>
            <div>
              <h3>{t("سجل التواصل الداخلي", "Internal contact notes")}</h3>
              {s.notes[c].map((a, i) => (
                <p key={i} dir="auto">
                  {a}
                </p>
              ))}
              {!actor && (
                <form
                  key={c}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!note.trim() || locks.current.has(c)) return;
                    const actions =
                      e.currentTarget.querySelector(".noteActions");
                    const fromButton =
                      document.activeElement ===
                      e.currentTarget.querySelector("button");
                    locks.current.add(c);
                    setFeedback((current) => ({ ...current, [c]: "saving" }));
                    const saved = await change(
                      (data) => {
                        data.notes[c].push(note.trim());
                        log(data, deals[0].id, [
                          "سُجل تواصل",
                          "Contact logged",
                        ]);
                      },
                      undefined,
                      true,
                    );
                    locks.current.delete(c);
                    if (saved)
                      setDrafts((current) => ({ ...current, [c]: "" }));
                    setFeedback((current) => ({
                      ...current,
                      [c]: saved ? "saved" : "error",
                    }));
                    requestAnimationFrame(() => {
                      if (!actions?.isConnected) return;
                      if (
                        fromButton &&
                        document.activeElement === document.body
                      ) {
                        actions
                          .querySelector<HTMLElement>("[role=status]")
                          ?.focus({ preventScroll: true });
                      }
                      actions.scrollIntoView({ block: "nearest" });
                    });
                  }}
                >
                  <textarea
                    aria-label={t("ملاحظة داخلية", "Internal note")}
                    ref={noteField}
                    dir="auto"
                    readOnly={busy}
                    placeholder={t(
                      "اكتب ملاحظة للفريق",
                      "Write a note for the team",
                    )}
                    value={note}
                    onChange={(e) => write(e.target.value)}
                  />
                  <div className="noteActions between wrap">
                    <small
                      role="status"
                      tabIndex={-1}
                      className={feedback[c] === "error" ? "red" : ""}
                    >
                      {feedback[c] === "error"
                        ? t(
                            "تعذّر الحفظ. حاول مجددًا.",
                            "Save failed. Try again.",
                          )
                        : feedback[c] === "saved"
                          ? t(
                              "حُفظت الملاحظة على الجهاز",
                              "Note saved on device",
                            )
                          : note.trim()
                            ? t("مسودة غير محفوظة", "Unsaved draft")
                            : ""}
                    </small>
                    <button
                      disabled={busy || !note.trim()}
                      className={note.trim() ? "primary" : "outline"}
                    >
                      {busy
                        ? t("جارٍ الحفظ", "Saving")
                        : t("حفظ الملاحظة", "Save note")}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
          <h3>{t("سجل الأحداث", "Event log")}</h3>
          <Events
            events={s.events.filter((e) => deals.some((a) => a.id === e.id))}
          />
        </section>
      </div>
    </>
  );
}

export function DealForm({ d, close }: { d?: Deal; close: () => void }) {
  const [x, set] = state(d || make(0, "", 0));
  return (
    <Dialog
      title={
        d
          ? t("تعديل الفرصة", "Edit opportunity")
          : t("فرصة جديدة", "New opportunity")
      }
      close={close}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!String(x.name).trim() || (x.stage === 4 && !x.reason.trim()))
            return;
          if (
            await change(
              (data) => {
                const a = d
                  ? find(data, d.id)
                  : make(
                      Math.max(0, ...data.deals.map((a) => a.id)) + 1,
                      x.name,
                      x.client,
                    );
                if (d && JSON.stringify(a) !== JSON.stringify(d)) throw Error();
                if (!d) data.deals.unshift(a);
                const previous = a.stage;
                transition(a, x.stage);
                Object.assign(a, {
                  name: x.name,
                  client: x.client,
                  date: x.date,
                  owner: x.owner,

                  reason: x.reason,
                  value: x.value,
                });
                const names = [
                  ["جديدة", "New"],
                  ["تأهيل", "Qualified"],
                  ["عرض سعر", "Quoted"],
                  ["فوز", "Won"],
                  ["خسارة", "Lost"],
                ];
                log(
                  data,
                  a.id,
                  previous !== x.stage
                    ? [
                        "انتقلت الفرصة إلى " + names[x.stage][0],
                        "Moved to " + names[x.stage][1],
                      ]
                    : d
                      ? ["حُدّثت الفرصة", "Opportunity saved"]
                      : ["أضيفت فرصة جديدة", "Opportunity added"],
                );
              },
              d ? undefined : "/pipeline",
            )
          )
            close();
        }}
      >
        <label>
          {t("اسم الفرصة", "Opportunity")}
          <input
            required
            value={l(x.name)}
            onChange={(e) => set({ ...x, name: e.target.value })}
          />
        </label>
        <label>
          {t("الشركة", "Company")}
          <select
            disabled={!!latest(x)}
            value={x.client}
            onChange={(e) => set({ ...x, client: +e.target.value })}
          >
            <Options items={clients} />
          </select>
        </label>
        <label>
          {t("القيمة (ر.س.)", "Value (SAR)")}
          <input
            required
            disabled={!!latest(x)}
            type="number"
            min="0"
            max="100000000"
            step=".01"
            defaultValue={x.value / 100}
            onChange={(e) =>
              set({ ...x, value: Math.round(+e.target.value * 100) })
            }
          />
        </label>
        <label>
          {t("الموعد", "Date")}
          <input
            required
            type="date"
            value={x.date}
            onChange={(e) => set({ ...x, date: e.target.value })}
          />
        </label>
        <label>
          {t("المسؤول", "Owner")}
          <select
            value={x.owner}
            onChange={(e) => set({ ...x, owner: +e.target.value })}
          >
            <Options items={people} />
          </select>
        </label>
        <label>
          {t("المرحلة", "Stage")}
          <select
            value={x.stage}
            onChange={(e) => set({ ...x, stage: +e.target.value })}
          >
            {stages().map((a, i) => (
              <option
                key={i}
                value={i}
                disabled={i === 3 || (latest(x) ? i < 2 : i === 2)}
              >
                {a}
              </option>
            ))}
          </select>
        </label>
        {x.stage === 4 && (
          <label>
            {t("سبب الخسارة", "Loss reason")}
            <input
              required
              value={x.reason}
              onChange={(e) => set({ ...x, reason: e.target.value })}
            />
          </label>
        )}
        <button className="primary">
          {t("حفظ الفرصة", "Save opportunity")}
        </button>
      </form>
    </Dialog>
  );
}
