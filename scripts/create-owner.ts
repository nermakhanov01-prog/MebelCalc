import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { randomBytes, scrypt as scryptCb } from "node:crypto";
import { promisify } from "node:util";
import { isValidSlug } from "../src/lib/slug";
import type { DraftContent } from "../src/types/profile";

const scrypt = promisify(scryptCb);

function arg(name: string): string {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? (process.argv[index + 1] ?? "") : "";
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scrypt(password, salt, 64)) as Buffer;
  return `scrypt$${salt}$${derived.toString("hex")}`;
}

const email = arg("email").trim().toLowerCase();
const password = arg("password");
const slug = arg("slug").trim().toLowerCase();
const name = arg("name").trim();
if (!email.includes("@") || password.length < 10 || !isValidSlug(slug) || name.length < 2) {
  throw new Error("Usage: --email --password --slug --name");
}

const url = process.env.DATABASE_MIGRATE_URL ?? process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_MIGRATE_URL required");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
await prisma.$executeRaw`SELECT set_config('app.platform', '1', false)`;

const draft: DraftContent = {
  name: { ru: name, kk: name },
  city: { ru: "", kk: "" },
  headline: { ru: "Мебель по вашим размерам", kk: "Сіздің өлшеміңіз бойынша жиһаз" },
  description: { ru: "Изготовление мебели на заказ.", kk: "Тапсырыспен жиһаз жасау." },
  status: "ACCEPTING_ORDERS",
  privacyPolicy: { ru: "Мы храним имя и телефон только для связи по заявке.", kk: "Аты мен телефон тек өтінім бойынша сақталады." },
  whatsappTemplate: { ru: "Здравствуйте! Меня интересует изготовление мебели.", kk: "Сәлеметсіз бе! Маған жиһаз керек." },
  offer: {
    title: { ru: "Получите предварительный расчет", kk: "Алдын ала есеп алыңыз" },
    body: { ru: "Оставьте заявку — мастер свяжется.", kk: "Өтінім қалдырыңыз." },
    primaryLabel: { ru: "Получить расчет", kk: "Есеп алу" },
    primaryAction: "QUOTE",
    secondaryLabel: { ru: "Записаться на замер", kk: "Өлшеуге жазылу" },
    secondaryAction: "MEASUREMENT",
    tone: "default",
  },
  contacts: [{ type: "LEAD_FORM", value: "", title: { ru: "Оставить заявку", kk: "Өтінім қалдыру" }, description: { ru: "Имя и телефон", kk: "Аты және телефон" }, enabled: true }],
  sections: [
    { type: "hero", enabled: true },
    { type: "contacts", enabled: true },
    { type: "portfolio", enabled: true },
    { type: "benefits", enabled: true },
    { type: "process", enabled: true },
    { type: "reviews", enabled: true },
    { type: "leadForm", enabled: true },
  ],
  benefits: [],
  process: [],
  reviews: [],
  branding: { accentColor: "#9a805b", defaultTheme: "SYSTEM", logoShape: "CIRCLE" },
  seo: { title: { ru: name, kk: name }, description: { ru: "Веб-визитка мебельного цеха", kk: "Жиһаз цехының веб-визиткасы" } },
};

const tenant = await prisma.tenant.create({ data: { slug, status: "ACTIVE" } });
const user = await prisma.user.upsert({
  where: { email },
  update: { passwordHash: await hashPassword(password) },
  create: { email, passwordHash: await hashPassword(password) },
});
await prisma.tenantMembership.create({ data: { tenantId: tenant.id, userId: user.id, role: "OWNER", displayName: "Owner" } });
const profile = await prisma.businessProfile.create({ data: { tenantId: tenant.id, isPublic: false } });
await prisma.profileDraft.create({ data: { tenantId: tenant.id, profileId: profile.id, content: draft } });
await prisma.brandingSettings.create({ data: { tenantId: tenant.id, profileId: profile.id } });
console.log(`Created owner ${email} for ${slug}`);
await prisma.$disconnect();
