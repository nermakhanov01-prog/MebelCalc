import { NextResponse } from "next/server";
import { withPlatform } from "@/server/database/tenant";
import { adminError, requireMutationOrigin, requirePlatformAdmin } from "@/server/admin";
import { readJsonBody } from "@/server/security/http";
import { hashPassword } from "@/server/security/crypto";
import { isValidSlug } from "@/lib/slug";
import type { DraftContent } from "@/types/profile";

function emptyDraft(name: string): DraftContent {
  const text = { ru: name, kk: name };
  return {
    name: text,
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
    contacts: [
      { type: "LEAD_FORM", value: "", title: { ru: "Оставить заявку", kk: "Өтінім қалдыру" }, description: { ru: "Имя и телефон", kk: "Аты және телефон" }, enabled: true },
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
    benefits: [],
    process: [],
    reviews: [],
    branding: { accentColor: "#9a805b", defaultTheme: "SYSTEM", logoShape: "CIRCLE" },
    seo: { title: text, description: { ru: "Веб-визитка мебельного цеха", kk: "Жиһаз цехының веб-визиткасы" } },
  };
}

export async function GET() {
  try {
    await requirePlatformAdmin();
    const tenants = await withPlatform((tx) =>
      tx.tenant.findMany({
        include: { profile: true, memberships: { include: { user: { select: { email: true } } } } },
        orderBy: { createdAt: "desc" },
      }),
    );
    return NextResponse.json({
      items: tenants.map((item) => ({
        id: item.id,
        slug: item.slug,
        status: item.status,
        isPublic: item.profile?.isPublic ?? false,
        owners: item.memberships.filter((member) => member.role === "OWNER").map((member) => member.user.email),
      })),
    });
  } catch (error) {
    return adminError(error);
  }
}

export async function POST(request: Request) {
  try {
    requireMutationOrigin(request);
    const admin = await requirePlatformAdmin();
    const body = (await readJsonBody(request)) as { slug?: string; name?: string; email?: string; password?: string };
    const slug = body.slug?.trim().toLowerCase() ?? "";
    if (!isValidSlug(slug) || !body.name?.trim() || !body.email?.includes("@") || !body.password || body.password.length < 10) {
      throw Object.assign(new Error("VALIDATION_ERROR"), { status: 400 });
    }
    const passwordHash = await hashPassword(body.password);
    const created = await withPlatform(async (tx) => {
      const tenant = await tx.tenant.create({ data: { slug, status: "ACTIVE" } });
      const user = await tx.user.upsert({
        where: { email: body.email!.trim().toLowerCase() },
        update: {},
        create: { email: body.email!.trim().toLowerCase(), passwordHash },
      });
      await tx.tenantMembership.create({
        data: { tenantId: tenant.id, userId: user.id, role: "OWNER", displayName: "Owner" },
      });
      const profile = await tx.businessProfile.create({ data: { tenantId: tenant.id, isPublic: false } });
      const draft = emptyDraft(body.name!.trim());
      await tx.profileDraft.create({ data: { tenantId: tenant.id, profileId: profile.id, content: draft } });
      await tx.brandingSettings.create({ data: { tenantId: tenant.id, profileId: profile.id } });
      await tx.auditLog.create({
        data: { tenantId: tenant.id, actorId: admin.userId, action: "tenant.create", entity: "tenant", entityId: tenant.id },
      });
      return tenant;
    });
    return NextResponse.json({ id: created.id, slug: created.slug }, { status: 201 });
  } catch (error) {
    return adminError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    requireMutationOrigin(request);
    const admin = await requirePlatformAdmin();
    const body = (await readJsonBody(request)) as { id?: string; status?: "ACTIVE" | "DISABLED" };
    if (!body.id || (body.status !== "ACTIVE" && body.status !== "DISABLED")) {
      throw Object.assign(new Error("VALIDATION_ERROR"), { status: 400 });
    }
    await withPlatform(async (tx) => {
      await tx.tenant.update({ where: { id: body.id }, data: { status: body.status } });
      if (body.status === "DISABLED") {
        await tx.businessProfile.updateMany({ where: { tenantId: body.id }, data: { isPublic: false } });
      }
      await tx.auditLog.create({
        data: { tenantId: body.id, actorId: admin.userId, action: "tenant.status", entity: "tenant", entityId: body.id, metadata: { status: body.status } },
      });
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return adminError(error);
  }
}
