import type { Label, Quote, Line, Task } from "./domain.ts";
export type Scope = { output: Label; days: number; steps: Label[] };
type Service = Line & { scope: Scope };
function service(
  title: Label,
  price: number,
  days: number,
  output: Label,
  ...steps: Label[]
): Service {
  return {
    title,
    price: price * 100,
    qty: 100,
    scope: { days, output, steps },
  };
}
export const services = [
  service(
    ["تخطيط تجربة المستخدم", "Experience planning"],
    1200,
    2,
    ["خريطة تدفق المستخدم", "User flow map"],
    ["تحديد مسارات المستخدم", "Map journeys"],
    ["مراجعة هيكل الصفحات", "Review sitemap"],
  ),
  service(
    ["تصميم واجهات الموقع", "Website design"],
    3200,
    4,
    ["تصميم متجاوب لثلاث صفحات", "Three responsive layouts"],
    ["رسم النماذج الأولية", "Wireframe pages"],
    ["تصميم شاشات الجوال والويب", "Design mobile and web layouts"],
  ),
  service(
    ["تجهيز الإطلاق", "Launch preparation"],
    1600,
    2,
    ["دليل التشغيل وملفات الإطلاق", "Launch files and operating guide"],
    ["اختبار قابلية الاستخدام", "Usability review"],
    ["تسليم ملفات الإطلاق", "Hand off launch files"],
  ),
  service(
    ["بناء الهوية", "Brand identity"],
    2800,
    4,
    ["الشعار ونظام الألوان", "Logo and colour system"],
    ["تحديد الاتجاه البصري", "Define art direction"],
    ["تصميم الشعار", "Design logo"],
  ),
  service(
    ["تطبيقات العلامة", "Brand applications"],
    1400,
    2,
    ["قوالب ثلاث منصات", "Three social templates"],
    ["تصميم القوالب", "Create templates"],
    ["مراجعة دليل الاستخدام", "Review guidelines"],
  ),
  service(
    ["نظام مكونات التطبيق", "App component library"],
    2400,
    3,
    ["مكتبة مكونات تفاعلية", "Interactive component library"],
    ["بناء المكونات", "Build components"],
    ["توثيق الحالات", "Document states"],
  ),
  service(
    ["نموذج التطبيق", "App prototype"],
    3600,
    5,
    ["نموذج تفاعلي لخمس شاشات", "Clickable five-screen prototype"],
    ["رسم الشاشات", "Design screens"],
    ["ربط الانتقالات", "Connect transitions"],
  ),
];
export const kits: { name: Label; description: Label; items: number[] }[] = [
  {
    name: ["إطلاق موقع", "Website launch"],
    description: [
      "من خريطة التصفح إلى واجهات متجاوبة وملفات جاهزة للإطلاق.",
      "From user journeys to responsive layouts and launch files.",
    ],
    items: [0, 1, 2],
  },
  {
    name: ["هوية العلامة", "Visual identity"],
    description: [
      "هوية بصرية وتطبيقات متناسقة لقنوات التواصل.",
      "A visual identity and coordinated social templates.",
    ],
    items: [3, 4],
  },
  {
    name: ["تجربة تطبيق", "App experience"],
    description: [
      "مسارات المستخدم ومكتبة المكونات ونموذج تفاعلي للاختبار.",
      "User journeys, components and a testable prototype.",
    ],
    items: [0, 5, 6],
  },
];
export function insert(
  q: Quote,
  type: "kit" | "service",
  index: number,
): Quote {
  if (type === "kit") {
    const k = kits[index];
    if (!k) throw Error();
    return {
      ...q,
      off: 0,
      bundle: k.name,
      lines: structuredClone(k.items.map((i) => services[i])),
    };
  }
  if (!services[index] || q.lines.length >= 50) throw Error();
  return { ...q, lines: [...q.lines, structuredClone(services[index])] };
}
export function plan(q: Quote, day: (delta: number) => string) {
  const tasks: Task[] = [];
  let elapsed = 0;
  q.lines.forEach((a, phase) => {
    const scope = a.scope;
    if (!scope) return;
    scope.steps.forEach((title, i) => {
      tasks.push({
        title,
        phase,
        owner: [0, 1, 2][(phase + i) % 3],
        status: 0,
        dep: tasks.length - 1,
        due: day(
          elapsed + Math.ceil((scope.days * (i + 1)) / scope.steps.length),
        ),
      });
    });
    elapsed += scope.days;
  });
  return tasks;
}
export function milestones(
  q: Quote,
  tasks: Pick<Task, "phase" | "status" | "due">[],
) {
  return q.lines.flatMap((line, index) => {
    if (!line.scope) return [];
    const ts = tasks.filter((a) => a.phase === index);
    return [
      {
        name: line.title,
        output: line.scope.output,
        days: line.scope.days,
        count: ts.length,
        finished: ts.filter((a) => a.status === 2).length,
        due: ts
          .map((a) => a.due)
          .sort()
          .at(-1),
      },
    ];
  });
}
