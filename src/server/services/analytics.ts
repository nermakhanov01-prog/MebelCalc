import "server-only";
import { getPrisma } from "@/server/database/client";
import { withTenant } from "@/server/database/tenant";
import { consumeRateLimit } from "@/server/security/rate-limit";
import { hmac } from "@/server/security/crypto";

const ALLOWED = new Set([
  "profile_viewed",
  "whatsapp_clicked",
  "telegram_clicked",
  "phone_clicked",
  "portfolio_opened",
  "portfolio_item_viewed",
  "lead_form_opened",
  "lead_form_started",
  "lead_submit_failed",
]);

export async function recordPublicEvent(slug: string, body: Record<string, unknown>, ip: string, ua: string) {
  if (/bot|crawler|spider/i.test(ua)) return;
  const type = String(body.type ?? "");
  if (!ALLOWED.has(type)) {
    throw Object.assign(new Error("VALIDATION_ERROR"), { status: 400 });
  }
  const sessionId = String(body.sessionId ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) {
    throw Object.assign(new Error("VALIDATION_ERROR"), { status: 400 });
  }
  const ok = await consumeRateLimit(`evt:ip:${hmac(ip)}`, 120, 15 * 60_000);
  if (!ok) throw Object.assign(new Error("RATE_LIMITED"), { status: 429 });

  const prisma = getPrisma();
  const rows = await prisma.$queryRaw<Array<{ tenant_id: string }>>`SELECT tenant_id FROM lookup_published_tenant(${slug})`;
  const tenantId = rows[0]?.tenant_id;
  if (!tenantId) throw Object.assign(new Error("NOT_FOUND"), { status: 404 });

  const referrerRaw = typeof body.referrer === "string" ? body.referrer : "";
  let referrer: string | null = null;
  try {
    referrer = referrerRaw ? new URL(referrerRaw).origin : null;
  } catch {
    referrer = null;
  }

  const utm = (camel: string, snake: string) => {
    const value = body[camel] ?? body[snake];
    return typeof value === "string" ? value.slice(0, 120) : null;
  };

  await withTenant(tenantId, (tx) =>
    tx.analyticsEvent.create({
      data: {
        tenantId,
        type,
        sessionId,
        utmSource: utm("utmSource", "utm_source"),
        utmMedium: utm("utmMedium", "utm_medium"),
        utmCampaign: utm("utmCampaign", "utm_campaign"),
        utmContent: utm("utmContent", "utm_content"),
        utmTerm: utm("utmTerm", "utm_term"),
        referrer,
        device: typeof body.device === "string" ? body.device.slice(0, 32) : null,
        categoryKey: typeof body.categoryKey === "string" ? body.categoryKey.slice(0, 64) : null,
        portfolioItemId: typeof body.portfolioItemId === "string" ? body.portfolioItemId : null,
      },
    }),
  );
}

export async function getAnalytics(tenantId: string, from: Date, to: Date) {
  return withTenant(tenantId, async (tx) => {
    const events = await tx.analyticsEvent.findMany({
      where: { tenantId, occurredAt: { gte: from, lte: to } },
    });
    const visits = events.filter((event) => event.type === "profile_viewed").length;
    const viewingSessions = new Set(events.filter((event) => event.type === "profile_viewed").map((event) => event.sessionId));
    const uniqueSessions = viewingSessions.size;
    const sessionsWithLead = new Set(
      events.filter((event) => event.type === "lead_submitted" && viewingSessions.has(event.sessionId)).map((event) => event.sessionId),
    ).size;
    const categoryCounts: Record<string, number> = {};
    for (const event of events.filter((item) => item.type === "lead_submitted" && item.categoryKey)) {
      categoryCounts[event.categoryKey as string] = (categoryCounts[event.categoryKey as string] ?? 0) + 1;
    }
    const campaigns: Record<string, number> = {};
    for (const event of events.filter((item) => item.type === "profile_viewed" && item.utmCampaign)) {
      campaigns[event.utmCampaign as string] = (campaigns[event.utmCampaign as string] ?? 0) + 1;
    }
    return {
      visits,
      uniqueSessions,
      whatsappClicks: events.filter((event) => event.type === "whatsapp_clicked").length,
      telegramClicks: events.filter((event) => event.type === "telegram_clicked").length,
      portfolioViews: events.filter((event) => event.type === "portfolio_opened" || event.type === "portfolio_item_viewed").length,
      formOpens: events.filter((event) => event.type === "lead_form_opened").length,
      leads: events.filter((event) => event.type === "lead_submitted").length,
      conversion: uniqueSessions === 0 ? 0 : sessionsWithLead / uniqueSessions,
      popularCategories: categoryCounts,
      campaigns,
    };
  });
}
