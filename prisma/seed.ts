import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { createHash, randomBytes, randomUUID, scrypt as scryptCb } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";
import type { DraftContent } from "../src/types/profile";

if (process.env.NODE_ENV === "production") {
  throw new Error("Seed is disabled in production");
}

const scrypt = promisify(scryptCb);
const mediaRoot = process.env.MEDIA_ROOT ?? "/data/media";
const url = process.env.DATABASE_MIGRATE_URL ?? process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL required");

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scrypt(password, salt, 64)) as Buffer;
  return `scrypt$${salt}$${derived.toString("hex")}`;
}

async function makeImage(color: string, label: string) {
  const text = await sharp({
    text: {
      text: `<span foreground="white">${label}</span>`,
      font: "Noto Sans",
      fontfile: path.join(process.cwd(), "src/fonts/NotoSans-Bold.ttf"),
      rgba: true,
      dpi: 144,
    },
  })
    .png()
    .toBuffer();
  const png = await sharp({
    create: { width: 1200, height: 900, channels: 3, background: color },
  })
    .composite([{ input: text, gravity: "centre" }])
    .png()
    .toBuffer();
  const image = sharp(png).rotate();
  const meta = await image.metadata();
  const id = randomUUID();
  await mkdir(mediaRoot, { recursive: true });
  const variants: Record<string, string> = {};
  for (const width of [320, 640, 960, 1440]) {
    const key = `${id}-${width}.webp`;
    await writeFile(path.join(mediaRoot, key), await image.clone().resize({ width, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer());
    variants[String(width)] = key;
  }
  return {
    id,
    storageKey: `${id}-1440.webp`,
    mime: "image/webp",
    width: meta.width ?? 1200,
    height: meta.height ?? 900,
    sha256: createHash("sha256").update(png).digest("hex"),
    variants,
  };
}

function draftFor(kind: "forma" | "astana"): DraftContent {
  const forma = kind === "forma";
  return {
    name: forma ? { ru: "Forma Mebel", kk: "Forma Mebel" } : { ru: "Astana Kitchen", kk: "Astana Kitchen" },
    city: forma ? { ru: "Алматы", kk: "Алматы" } : { ru: "Астана", kk: "Астана" },
    headline: { ru: "Мебель по вашим размерам", kk: "Сіздің өлшеміңіз бойынша жиһаз" },
    description: forma
      ? { ru: "Проектируем и изготавливаем кухни, шкафы и гардеробные.", kk: "Ас үй, шкаф және гардероб жасаймыз." }
      : { ru: "Кухни на заказ с замером и монтажом.", kk: "Өлшеу және монтажбен ас үй." },
    status: "ACCEPTING_ORDERS",
    privacyPolicy: {
      ru: "Мы храним имя и телефон только для связи по заявке. Срок хранения задаёт владелец компании.",
      kk: "Аты мен телефон тек өтінім бойынша байланыс үшін сақталады.",
    },
    whatsappTemplate: {
      ru: "Здравствуйте! Меня интересует изготовление мебели на заказ.",
      kk: "Сәлеметсіз бе! Маған тапсырыспен жиһаз керек.",
    },
    offer: {
      title: { ru: "Получите предварительный расчет стоимости мебели", kk: "Жиһаз құнының алдын ала есебін алыңыз" },
      body: { ru: "Оставьте заявку — мастер свяжется и уточнит размеры.", kk: "Өтінім қалдырыңыз — шебер хабарласады." },
      primaryLabel: { ru: "Получить расчет", kk: "Есеп алу" },
      primaryAction: "QUOTE",
      secondaryLabel: { ru: "Записаться на замер", kk: "Өлшеуге жазылу" },
      secondaryAction: "MEASUREMENT",
      tone: "default",
    },
    contacts: [
      { type: "WHATSAPP", value: forma ? "+77001234567" : "+77007654321", title: { ru: "WhatsApp", kk: "WhatsApp" }, description: { ru: "Ответим в рабочее время", kk: "Жұмыс уақытында жауап береміз" }, enabled: true },
      { type: "TELEGRAM", value: forma ? "forma_mebel" : "astana_kitchen", title: { ru: "Telegram", kk: "Telegram" }, description: { ru: "Написать в Telegram", kk: "Telegram-ға жазу" }, enabled: true },
      { type: "PHONE", value: forma ? "+77001234567" : "+77007654321", title: { ru: "Позвонить", kk: "Қоңырау шалу" }, description: { ru: "Прямой номер цеха", kk: "Цехтың тікелей нөмірі" }, enabled: true },
      { type: "LEAD_FORM", value: "", title: { ru: "Оставить заявку", kk: "Өтінім қалдыру" }, description: { ru: "Имя и телефон", kk: "Аты және телефон" }, enabled: true },
      { type: "PORTFOLIO", value: "", title: { ru: "Смотреть работы", kk: "Жұмыстарды қарау" }, description: { ru: "Портфолио цеха", kk: "Цех портфолиосы" }, enabled: true },
    ],
    sections: [
      { type: "hero", enabled: true },
      { type: "contacts", enabled: true },
      { type: "portfolio", enabled: true },
      { type: "benefits", enabled: true },
      { type: "process", enabled: true },
      { type: "reviews", enabled: true },
      { type: "leadForm", enabled: true },
    ],
    benefits: [{ title: { ru: "Замер и проект", kk: "Өлшеу және жоба" }, body: { ru: "Считаем по вашим размерам.", kk: "Сіздің өлшемдеріңізбен есептейміз." } }],
    process: [{ title: { ru: "Заявка", kk: "Өтінім" }, body: { ru: "Вы оставляете контакты.", kk: "Байланыс қалдырасыз." } }],
    reviews: [{ author: { ru: "Айгерим", kk: "Айгерім" }, body: { ru: "Кухню сделали аккуратно и в срок.", kk: "Ас үйді ұқыпты және уақытында жасады." } }],
    branding: {
      accentColor: forma ? "#9a805b" : "#3f5c4d",
      defaultTheme: "SYSTEM",
      logoShape: forma ? "CIRCLE" : "ROUNDED",
    },
    seo: {
      title: forma ? { ru: "Forma Mebel — мебель на заказ", kk: "Forma Mebel — тапсырыс жиһаз" } : { ru: "Astana Kitchen — кухни на заказ", kk: "Astana Kitchen" },
      description: { ru: "Веб-визитка мебельного цеха", kk: "Жиһаз цехының веб-визиткасы" },
    },
  };
}

async function seedCompany(slug: string, kind: "forma" | "astana", email: string) {
  const existing = await prisma.tenant.findUnique({ where: { slug } });
  if (existing) return;
  const passwordHash = await hashPassword("DemoOwner_2026!");
  const tenant = await prisma.tenant.create({ data: { slug, isDemo: true, status: "ACTIVE" } });
  const user = await prisma.user.upsert({
    where: { email },
    update: { passwordHash },
    create: { email, passwordHash },
  });
  await prisma.tenantMembership.create({
    data: { tenantId: tenant.id, userId: user.id, role: "OWNER", displayName: "Owner" },
  });

  const logo = await makeImage(kind === "forma" ? "#7a6342" : "#3f5c4d", slug);
  const hero = await makeImage("#9a805b", "kitchen");
  const itemPhoto = await makeImage("#6b655b", "project");
  for (const item of [logo, hero, itemPhoto]) {
    await prisma.mediaAsset.create({
      data: {
        id: item.id,
        tenantId: tenant.id,
        storageKey: item.storageKey,
        mime: item.mime,
        width: item.width,
        height: item.height,
        sha256: item.sha256,
        variants: item.variants,
      },
    });
  }

  const draft = draftFor(kind);
  draft.branding.logoMediaId = logo.id;
  draft.offer.imageMediaId = hero.id;

  const profile = await prisma.businessProfile.create({
    data: { tenantId: tenant.id, isPublic: true, defaultLocale: "ru" },
  });
  await prisma.profileDraft.create({
    data: { tenantId: tenant.id, profileId: profile.id, content: draft },
  });
  await prisma.brandingSettings.create({
    data: { tenantId: tenant.id, profileId: profile.id, accentColor: draft.branding.accentColor, logoMediaId: logo.id },
  });

  const category = await prisma.portfolioCategory.create({
    data: { tenantId: tenant.id, key: "kitchen", name: { ru: "Кухни", kk: "Ас үй" }, sortOrder: 1 },
  });
  const item = await prisma.portfolioItem.create({
    data: {
      tenantId: tenant.id,
      categoryId: category.id,
      title: { ru: "Кухня в тёплом дереве", kk: "Жылы ағаш ас үй" },
      summary: { ru: "Демонстрационный проект.", kk: "Демо жоба." },
      material: { ru: "ЛДСП", kk: "ЛДСП" },
      isDemo: true,
      sortOrder: 1,
    },
  });
  await prisma.portfolioImage.create({
    data: { tenantId: tenant.id, itemId: item.id, mediaId: itemPhoto.id, sortOrder: 1, alt: { ru: "Демо кухня", kk: "Демо ас үй" } },
  });

  const snapshot = {
    ...draft,
    categories: [{ key: "kitchen", name: { ru: "Кухни", kk: "Ас үй" } }],
    portfolio: [
      {
        id: item.id,
        categoryKey: "kitchen",
        title: { ru: "Кухня в тёплом дереве", kk: "Жылы ағаш ас үй" },
        summary: { ru: "Демонстрационный проект.", kk: "Демо жоба." },
        material: { ru: "ЛДСП", kk: "ЛДСП" },
        currency: "KZT",
        isDemo: true,
        images: [{ key: itemPhoto.storageKey, alt: { ru: "Демо кухня", kk: "Демо ас үй" }, width: itemPhoto.width, height: itemPhoto.height }],
      },
    ],
    media: {
      [logo.id]: logo.storageKey,
      [hero.id]: hero.storageKey,
      [itemPhoto.id]: itemPhoto.storageKey,
    },
  };

  const version = await prisma.profileVersion.create({
    data: { tenantId: tenant.id, profileId: profile.id, version: 1, snapshot, publishedBy: user.id },
  });
  await prisma.businessProfile.update({
    where: { id: profile.id },
    data: { publishedVersionId: version.id, isPublic: true },
  });
}

await prisma.$executeRaw`SELECT set_config('app.platform', '1', false)`;
await seedCompany("forma-mebel", "forma", "owner-forma@example.kz");
await seedCompany("astana-kitchen", "astana", "owner-astana@example.kz");
const adminHash = await hashPassword("PlatformAdmin_2026!");
await prisma.user.upsert({
  where: { email: "admin@example.kz" },
  update: { passwordHash: adminHash, isPlatformAdmin: true },
  create: { email: "admin@example.kz", passwordHash: adminHash, isPlatformAdmin: true },
});
console.log("Seed complete");
await prisma.$disconnect();
