import { make, save, decide, day, validate, seed, fresh } from "../domain.ts";
export function agingFixture() {
  const real = Date.now;
  try {
    Date.now = () => Date.parse("2026-12-13T09:00:00Z");
    const s = seed();
    for (const [id, client, offset, amount, ar, en] of [
      [9, 0, -38, 420000, "تصميم منصة العملاء", "Client platform design"],
      [10, 0, -31, 155075, "اختبار تجربة التسجيل", "Sign-up usability review"],
      [11, 1, -47, 365000, "دليل الهوية", "Identity system"],
      [12, 2, -12, 228040, "موقع الوحدات", "Residential listings"],
      [13, 3, -7, 176000, "رحلة التسجيل", "Enrollment journey"],
      [14, 2, 0, 139500, "خرائط المشروع", "Site maps"],
      [15, 1, 6, 269900, "حزمة الإطلاق", "Launch package"],
      [16, 3, null, 115000, "لوحة المتعلم", "Learner dashboard"],
      [17, 0, -19, 82500, "مكتبة الواجهات", "Component library"],
      [18, 1, -2, 49999, "مراجعة الطباعة", "Print review"],
      [19, 0, -80, 985000, "عقد مؤرشف", "Archived sample"],
    ]) {
      const d = make(id, [ar, en], client);
      s.deals.push(d);
      save(
        s,
        d,
        {
          ...fresh(),
          off: 0,
          lines: [{ title: d.name, qty: 100, price: amount }],
        },
        true,
      );
      decide(s, d, 1);
      if (offset === null) delete d.account;
      else d.account.due = day(offset);
      if (id === 19) d.archived = true;
    }
    return validate(s);
  } finally {
    Date.now = real;
  }
}
