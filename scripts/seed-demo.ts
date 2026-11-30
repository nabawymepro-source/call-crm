import "dotenv/config";
import bcrypt from "bcryptjs";
import { CallResult, ContainerStatus, DealStatus, Role, WorkEndReason } from "../src/generated/prisma/enums";
import { prisma } from "../src/server/prisma";
import { normalizeCompanyName } from "../src/lib/company-name";
import { phoneDigits } from "../src/lib/phone";
import { startOfDayInZone } from "../src/lib/time";

const SLUG = "demo";
const TIME_ZONE = "Africa/Cairo";
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const PEOPLE = [
  { key: "manager", name: "أحمد سالم", email: "manager@demo.test", role: Role.MANAGER },
  { key: "sara", name: "سارة محمود", email: "sara@demo.test", role: Role.STAFF },
  { key: "omar", name: "عمر حسن", email: "omar@demo.test", role: Role.STAFF },
  { key: "mona", name: "منى عادل", email: "mona@demo.test", role: Role.STAFF },
] as const;

const PRODUCTS = [
  { name: "بطاطا", color: "#a16207" },
  { name: "ليمون", color: "#eab308" },
  { name: "فراولة", color: "#dc2626" },
  { name: "برتقال", color: "#ea580c" },
  { name: "بصل", color: "#7c3aed" },
];

const COMPANIES: [string, string, string, string][] = [
  ["Gulf Fresh Trading", "Khalid Al Mansoori", "+971 50 123 4401", "الإمارات"],
  ["Al Noor Foodstuff LLC", "Faisal Rahman", "+971 55 220 1187", "الإمارات"],
  ["مؤسسة الريان للمواد الغذائية", "عبدالله القحطاني", "+966 55 310 7720", "السعودية"],
  ["شركة الأفق للاستيراد", "ماجد العتيبي", "+966 50 441 9032", "السعودية"],
  ["Desert Rose Imports", "Hamad Al Thani", "+974 5512 3390", "قطر"],
  ["Kuwait Green Market Co.", "Yousef Al Sabah", "+965 9901 2245", "الكويت"],
  ["Muscat Fresh Produce", "Salim Al Harthy", "+968 9210 4456", "عمان"],
  ["Bahrain Valley Foods", "Ali Hasan", "+973 3611 7788", "البحرين"],
  ["Hamburg Frischimport GmbH", "Jonas Weber", "+49 40 5550 1290", "ألمانيا"],
  ["Rotterdam Fruit Partners", "Pieter de Vries", "+31 10 555 0187", "هولندا"],
  ["London Veg Wholesale Ltd", "Sarah Collins", "+44 20 7946 0321", "بريطانيا"],
  ["Milano Ortofrutta Srl", "Luca Bianchi", "+39 02 5550 4412", "إيطاليا"],
  ["Athens Agro Trade", "Nikos Papadopoulos", "+30 21 0555 7781", "اليونان"],
  ["Moscow Fresh Line", "Dmitry Ivanov", "+7 495 555 0144", "روسيا"],
  ["Odessa Food Import", "Andriy Koval", "+380 48 555 2291", "أوكرانيا"],
  ["Beirut Market Supplies", "Rami Haddad", "+961 3 555 812", "لبنان"],
  ["عمان للتجارة والتوريد", "خالد الزعبي", "+962 79 555 4120", "الأردن"],
  ["Baghdad Fresh Co.", "Mustafa Karim", "+964 770 555 3381", "العراق"],
  ["Tripoli Food Company", "Omar Ben Ali", "+218 91 555 6670", "ليبيا"],
  ["Sudan Agro Supply", "Hassan Osman", "+249 91 555 2208", "السودان"],
  ["Nairobi Fresh Distributors", "Peter Mwangi", "+254 712 555 019", "كينيا"],
  ["Lagos Prime Foods", "Chinedu Okafor", "+234 803 555 1172", "نيجيريا"],
  ["Istanbul Taze Gıda", "Mehmet Yılmaz", "+90 212 555 4471", "تركيا"],
  ["Karachi Food Traders", "Imran Sheikh", "+92 21 555 9013", "باكستان"],
  ["Dhaka Fresh Import", "Rafiq Ahmed", "+880 17 5555 2210", "بنجلاديش"],
  ["Singapore Fresh Hub", "Wei Ming Tan", "+65 6555 0182", "سنغافورة"],
  ["Kuala Lumpur Agro", "Ahmad Faizal", "+60 3 5555 7712", "ماليزيا"],
  ["Hong Kong Fruit House", "Kelvin Chan", "+852 5555 3341", "هونج كونج"],
  ["Montreal Produce Inc.", "Marc Tremblay", "+1 514 555 0199", "كندا"],
  ["Dublin Fresh Foods", "Aoife Murphy", "+353 1 555 2278", "أيرلندا"],
  ["Lyon Primeurs SARL", "Julien Martin", "+33 4 5555 1180", "فرنسا"],
  ["Warsaw Owoce Sp.", "Piotr Nowak", "+48 22 555 3390", "بولندا"],
  ["Prague Fresh s.r.o.", "Tomáš Novák", "+420 2 5555 7713", "التشيك"],
  ["Riyadh Star Foods", "Nasser Al Dosari", "+966 54 555 8812", "السعودية"],
  ["Jeddah Coast Trading", "Tariq Bakr", "+966 56 555 2231", "السعودية"],
  ["Sharjah Fresh Point", "Imad Saleh", "+971 52 555 9944", "الإمارات"],
  ["Doha Prime Produce", "Mohammed Al Kuwari", "+974 3355 6620", "قطر"],
  ["Erbil Market Co.", "Karwan Aziz", "+964 750 555 4402", "العراق"],
  ["Casablanca Agro Import", "Youssef Alami", "+212 6 5555 1190", "المغرب"],
  ["Tunis Fresh Trade", "Sami Trabelsi", "+216 98 555 330", "تونس"],
];

const NOTES: Record<CallResult, string[]> = {
  INTERESTED: [
    "مهتمين جدًا. طالبين عرض سعر لكونتينر ٤٠ قدم تسليم الشهر الجاي.",
    "عايزين عينة الأول. هنبعت عينة الأسبوع ده ونكلمهم بعدها.",
    "رافضين البطاطا بسبب السعر، بس مهتمين بالبرتقال والليمون.",
    "طلبوا مواصفات التعبئة وشهادة المنشأ. الخطوة الجاية: نبعت العرض.",
    "السعر مناسب لهم. مستنيين موافقة المدير المالي.",
  ],
  NOT_INTERESTED: [
    "عندهم مورد ثابت ومش ناويين يغيروا السنة دي.",
    "السعر أعلى من السوق عندهم بحوالي ١٠٪.",
    "مش بيستوردوا من مصر حاليًا بسبب مشاكل شحن قبل كده.",
  ],
  NO_ANSWER: ["محدش رد. هجرب تاني بكرة الصبح.", "التليفون مقفول.", "رن كتير ومحدش رد."],
  CALL_BACK: [
    "المسؤول مسافر. قالوا نكلمه الأسبوع الجاي.",
    "طلبوا نكلمهم بعد ما يخلصوا جرد المخازن.",
    "عندهم اجتماع، قالوا نكلمهم بعد يومين.",
  ],
};

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

async function wipe(tenantId: string) {
  const where = { tenantId };
  await prisma.container.deleteMany({ where });
  await prisma.payment.deleteMany({ where });
  await prisma.deal.deleteMany({ where });
  await prisma.callProduct.deleteMany({ where });
  await prisma.call.deleteMany({ where });
  await prisma.company.deleteMany({ where });
  await prisma.workSession.deleteMany({ where });
  await prisma.auditEvent.deleteMany({ where });
  await prisma.pushSubscription.deleteMany({ where });
  await prisma.product.deleteMany({ where });
  await prisma.user.deleteMany({ where });
}

async function main() {
  const password = process.env.DEMO_PASSWORD;
  if (!password || password.length < 8) throw new Error("DEMO_PASSWORD must be at least 8 characters");
  const random = seeded(42);
  const pick = <T,>(items: readonly T[]) => items[Math.floor(random() * items.length)];
  const now = new Date();
  const todayStart = startOfDayInZone(now, TIME_ZONE);

  const tenant = await prisma.tenant.upsert({
    where: { slug: SLUG },
    update: { name: "شركة النخيل للتصدير (تجريبي)", timeZone: TIME_ZONE },
    create: { slug: SLUG, name: "شركة النخيل للتصدير (تجريبي)", timeZone: TIME_ZONE },
  });
  await wipe(tenant.id);
  const tenantId = tenant.id;

  const passwordHash = await bcrypt.hash(password, 10);
  const users: Record<string, string> = {};
  for (const person of PEOPLE) {
    const user = await prisma.user.create({
      data: { tenantId, name: person.name, email: person.email, role: person.role, passwordHash },
    });
    users[person.key] = user.id;
  }
  const staff = [users.sara, users.omar, users.mona];

  const products = [];
  for (const [index, product] of PRODUCTS.entries()) {
    products.push(await prisma.product.create({ data: { tenantId, ...product, sortOrder: index } }));
  }

  const companies = [];
  for (const [name, contactPerson, phone, country] of COMPANIES) {
    const createdById = pick(staff);
    companies.push(
      await prisma.company.create({
        data: {
          tenantId,
          name,
          normalizedName: normalizeCompanyName(name),
          contactPerson,
          phone,
          phoneDigits: phoneDigits(phone),
          email: `info@${name.toLowerCase().replace(/[^a-z]+/g, "")}.example`.replace("@.", "@company."),
          country,
          createdById,
          createdAt: new Date(now.getTime() - 20 * DAY),
        },
      }),
    );
  }

  const called = companies.slice(0, 30);
  const uncalled = companies.slice(30);
  const results = [
    CallResult.INTERESTED,
    CallResult.INTERESTED,
    CallResult.NOT_INTERESTED,
    CallResult.NO_ANSWER,
    CallResult.CALL_BACK,
    CallResult.INTERESTED,
  ];
  const lastCall = new Map<string, { id: string; userId: string; at: Date; result: CallResult }>();

  for (let day = 13; day >= 0; day--) {
    const dayStart = new Date(todayStart.getTime() - day * DAY);
    const weekday = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, weekday: "short" }).format(dayStart);
    if (weekday === "Fri") continue;
    for (const userId of staff) {
      const startedAt = new Date(dayStart.getTime() + (9 + random()) * HOUR);
      const workday = day === 0 ? null : new Date(dayStart.getTime() + (16 + random() * 2) * HOUR);
      await prisma.workSession.create({
        data: { tenantId, userId, startedAt, endedAt: workday, endReason: workday ? WorkEndReason.MANUAL : null, createdById: userId },
      });
      const limitHour = day === 0 ? Math.min(16, (now.getTime() - dayStart.getTime()) / HOUR) : 16;
      const count = day === 0 ? 3 : 2 + Math.floor(random() * 4);
      for (let i = 0; i < count; i++) {
        const calledAt = new Date(dayStart.getTime() + (9.5 + random() * Math.max(limitHour - 9.5, 0.5)) * HOUR);
        if (calledAt > now) continue;
        const company = pick(called);
        const result = pick(results);
        const followUpOn =
          result === CallResult.CALL_BACK || (result === CallResult.INTERESTED && random() < 0.5)
            ? startOfDayInZone(new Date(calledAt.getTime() + (1 + Math.floor(random() * 6)) * DAY), TIME_ZONE)
            : null;
        const call = await prisma.call.create({
          data: {
            tenantId,
            companyId: company.id,
            userId,
            calledAt,
            result,
            notes: pick(NOTES[result]),
            followUpOn,
            createdById: userId,
          },
        });
        if (result === CallResult.INTERESTED || result === CallResult.NOT_INTERESTED) {
          const chosen = [...new Set([pick(products), ...(random() < 0.4 ? [pick(products)] : [])])];
          await prisma.callProduct.createMany({
            data: chosen.map((p) => ({ tenantId, callId: call.id, productId: p.id, createdById: userId })),
          });
        }
        const previous = lastCall.get(company.id);
        if (!previous || previous.at < calledAt) lastCall.set(company.id, { id: call.id, userId, at: calledAt, result });
      }
    }
  }

  for (const company of called) {
    const latest = await prisma.call.aggregate({ where: { companyId: company.id }, _max: { calledAt: true } });
    await prisma.company.update({ where: { id: company.id }, data: { lastCalledAt: latest._max.calledAt } });
  }
  for (const [index, company] of uncalled.entries()) {
    if (index < 8) {
      await prisma.company.update({
        where: { id: company.id },
        data: { assignedToId: staff[index % staff.length], assignedAt: new Date(now.getTime() - 2 * DAY) },
      });
    }
  }

  const interested = called.filter((c) => lastCall.get(c.id)?.result === CallResult.INTERESTED);
  const dealCompanies = (interested.length >= 4 ? interested : called).slice(0, 4);
  const plans = [
    {
      title: "بطاطا، ٣ كونتينرات ٤٠ قدم",
      total: 54000,
      currency: "USD",
      status: DealStatus.ACTIVE,
      payments: [
        { amount: 16200, due: -25, paid: true },
        { amount: 18900, due: -4, paid: false },
        { amount: 18900, due: 20, paid: false },
      ],
      containers: [ContainerStatus.DELIVERED, ContainerStatus.SHIPPED, ContainerStatus.DOCS_READY],
    },
    {
      title: "برتقال فالنسيا، كونتينرين",
      total: 31000,
      currency: "EUR",
      status: DealStatus.ACTIVE,
      payments: [
        { amount: 9300, due: -10, paid: true },
        { amount: 21700, due: 12, paid: false },
      ],
      containers: [ContainerStatus.PREPARING_DOCS, ContainerStatus.PREPARING_DOCS],
    },
    {
      title: "ليمون أضاليا، كونتينر واحد",
      total: 14500,
      currency: "USD",
      status: DealStatus.COMPLETED,
      payments: [
        { amount: 7250, due: -40, paid: true },
        { amount: 7250, due: -15, paid: true },
      ],
      containers: [ContainerStatus.DELIVERED],
    },
    {
      title: "فراولة مجمدة، ٤ كونتينرات",
      total: 96000,
      currency: "USD",
      status: DealStatus.ACTIVE,
      payments: [{ amount: 28800, due: 3, paid: false }],
      containers: [],
    },
  ];

  for (const [index, plan] of plans.entries()) {
    const company = dealCompanies[index];
    const source = lastCall.get(company.id);
    const ownerId = source?.userId ?? staff[index % staff.length];
    const deal = await prisma.deal.create({
      data: {
        tenantId,
        companyId: company.id,
        ownerId,
        callId: source?.id ?? null,
        title: plan.title,
        totalAmount: plan.total,
        currency: plan.currency,
        status: plan.status,
        createdById: ownerId,
        createdAt: new Date(now.getTime() - (30 - index * 5) * DAY),
      },
    });
    for (const payment of plan.payments) {
      const dueOn = new Date(todayStart.getTime() + payment.due * DAY);
      await prisma.payment.create({
        data: { tenantId, dealId: deal.id, amount: payment.amount, dueOn, paidAt: payment.paid ? dueOn : null, createdById: ownerId },
      });
    }
    for (const [number, status] of plan.containers.entries()) {
      await prisma.container.create({
        data: {
          tenantId,
          dealId: deal.id,
          number: number + 1,
          status,
          reference: status === ContainerStatus.PREPARING_DOCS ? null : `MSCU${4410200 + index * 10 + number}`,
          createdById: ownerId,
        },
      });
    }
  }

  const [callCount, companyCount] = await Promise.all([prisma.call.count({ where: { tenantId } }), prisma.company.count({ where: { tenantId } })]);
  console.log(`Demo ready: ${companyCount} companies, ${callCount} calls, ${plans.length} deals, ${PEOPLE.length} people.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
