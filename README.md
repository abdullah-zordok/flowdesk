# FlowDesk

FlowDesk | Freelance workspace for projects, contracts and billing

ديمو عربي وإنجليزي محلي لتشغيل وكالة خدمات. كل السجلات تجريبية. لا تضع بيانات شخصية أو حساسة. يستطيع أي مستخدم للمتصفح تبديل الدور وقراءة المخزن المحلي. المسارات الرقمية للتجربة فقط.

## Quick start

Node.js 24 and npm

```sh
npm ci
npm test
npm run build
npm run dev
```

Open the local URL printed by the development server. The production build is in `dist/`.

This portfolio demo runs in the browser. Use sample data only.

[Asset credits and licensing](ASSETS.md)

## FlowDesk demo workspace

الحفظ السحابي اختياري للمدير في التجربة. لا تُدخل بيانات حقيقية، حتى في العناوين والتعليقات ومراجع الدفعات. الاستعادة تستبدل مساحة FlowDesk المحلية بما فيها الحقول المستبعدة من النسخة. احفظ فقط بيانات وهمية يمكن الاستغناء عنها. تظل الواجهة المحلية قابلة للاستخدام عند تعذر الوصول إلى الخادم.

- The browser reads only IndexedDB FlowDesk workspace key 1 on explicit save. Restore and demo reset replace this record transactionally before reload. Language, role and other applications are untouched. The toolbar is detached on client portal routes and for team members. Demo roles are UI controls, not authentication.
- Contact notes, team chat, time notes, private review and scope notes and reversal explanations are excluded. Reversals retain their timestamp and a generic marker. The workspace schema rejects unknown fields and common email, phone and embedded file patterns. Free text such as contract descriptions, client comments and payment references must be fictional. Pattern checks cannot identify every personal detail.
- The server validates the workspace and previously saved contracts, amendments and payment history before deriving eight sets of records. All amounts are integer halalas. Partial payments reduce outstanding balances and reversals stop counting toward paid totals. Invoice aging uses Riyadh calendar dates at save time. Settled and archived contracts do not add to outstanding client totals. Local reports recalculate for the current date.
- A save cannot replace accepted history with a freshly seeded ledger. Restore the saved version or explicitly delete the old cloud copy before saving a separate demo. The workspace is limited to 512 KiB and 2,500 projected rows combined.
- Run the domain projection tests with Node 24 using `node --experimental-strip-types --test qa/domain-cloud.test.mjs`. The isolated fixture in `qa/fixture.mjs` needs no browser or database.

## Guest workspace API

الحفظ السحابي اختياري لكل متصفح. استخدم بيانات تجريبية فقط. الحفظ والاستعادة والحذف تتم من زر السحابة. مسح ملفات تعريف الارتباط يفقدك الوصول للنسخة المحفوظة.

The local UI works offline after loading. A manual save sends a validated snapshot to a Node Vercel Function. No sign-in is required. The server uses Zod, Drizzle and PostgreSQL. A random HttpOnly cookie identifies this browser for 30 days of inactivity. Only its scoped hash is stored in the database. Restore explicitly before editing a copy from another tab. A version conflict preserves the local changes and rejects the write.

1. Use Node 24 and run `npm ci`. In a disposable local PostgreSQL database run `db/schema.sql` once as an administrator. Set the generated application role's password separately using psql's `\password`.
2. Set `DATABASE_URL` in the server process environment with that restricted role. Use a loopback host for local tests. Never expose the URL through a Vite variable.
3. Run `npm test`, `npm run build`, `npm run test:api` and `npm run preview:api`. The standard front-end dev server alone does not serve the API. Integration tests require a disposable local database.
4. Deploy with the normal build command and a sensitive `DATABASE_URL` pointing to Supabase's transaction pooler on port 6543. Schedule `db/expire.sql` hourly as the migration owner. The build generates the server bundle outside the static site.

The endpoint at `/api/workspace` requires the header `X-Workspace: 1`. GET reads the snapshot. PUT and DELETE require same-origin JSON and a matching version. Writes replace the snapshot and its domain rows in one transaction under row-level security. Limits include 512 KiB input, 2,500 projected rows and 40 writes per IP per minute. Only use sample data.


## Agency deliveries

Open **Projects → Deliveries** (`/deliveries`). The owner filter uses the project owner. The next actor follows phase state. Links preserve the queue and select the published version. Follow-ups are device-only and stripped from guest backups. A restore cannot erase an existing submission or overwrite an earlier customer decision. Explicit sample reset clears local data.

Managers can classify client feedback at `/changes/:id?key=…`. Creating an amendment opens a client-visible request. Pricing and planning remain in the draft until shared. The manager may cancel that draft before publishing. The portal prints the approved submission via `/handoff/:id?key=…&quote=…`. These links identify demo records, not authentication credentials.

After building, run `node qa/fourth.mjs` and `node qa/deliveries.mjs` in sequence. Set FLOW_PORT for a local port and FLOW_EVIDENCE for screenshots. Use only an isolated demo browser and disposable PostgreSQL for API testing.
