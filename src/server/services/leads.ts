import "server-only";
import { getPrisma } from "@/server/database/client";
import { withTenant } from "@/server/database/tenant";
import { consumeRateLimit } from "@/server/security/rate-limit";
import { hashRequest, hmac } from "@/server/security/crypto";
import { leadInputSchema, type LeadInput } from "@/schemas/lead";
import { loadPublishedProfile } from "./profile";

export async function createPublicLead(slug: string, raw: unknown, idempotencyKey: string, ip: string) {
  if (!/^[0-9a-f-]{36}$/i.test(idempotencyKey)) {
    throw Object.assign(new Error("VALIDATION_ERROR"), { status: 400, fields: { idempotencyKey: "INVALID" } });
  }
  const parsed = leadInputSchema.safeParse(raw);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fields[String(issue.path[0] ?? "form")] = issue.message;
    }
    throw Object.assign(new Error("VALIDATION_ERROR"), { status: 400, fields });
  }
  const input = parsed.data;
  if (input.website) {
    throw Object.assign(new Error("VALIDATION_ERROR"), { status: 400 });
  }
  if (input.formStartedAt && Date.now() - input.formStartedAt < 1200) {
    throw Object.assign(new Error("RATE_LIMITED"), { status: 429 });
  }

  const profile = await loadPublishedProfile(slug, input.locale);
  if (!profile) throw Object.assign(new Error("NOT_FOUND"), { status: 404 });

  const prisma = getPrisma();
  const tenantRows = await prisma.$queryRaw<Array<{ tenant_id: string }>>`SELECT tenant_id FROM lookup_published_tenant(${slug})`;
  const tenantId = tenantRows[0]?.tenant_id;
  if (!tenantId) throw Object.assign(new Error("NOT_FOUND"), { status: 404 });

  const requestHash = hashRequest({
    intent: input.intent,
    name: input.name,
    phone: input.phone,
    categoryKey: input.categoryKey ?? null,
    portfolioItemId: input.portfolioItemId ?? null,
    comment: input.comment ?? null,
    budget: input.budget ?? null,
    dimensions: input.dimensions ?? null,
    preferredDate: input.preferredDate ?? null,
  });

  const existing = await withTenant(tenantId, (tx) =>
    tx.lead.findUnique({ where: { tenantId_idempotencyKey: { tenantId, idempotencyKey } } }),
  );
  if (existing) {
    if (existing.requestHash !== requestHash) {
      throw Object.assign(new Error("CONFLICT"), { status: 409 });
    }
    return { id: existing.id, number: existing.number, replayed: true };
  }

  const ipOk = await consumeRateLimit(`lead:ip:${hmac(ip)}`, 8, 15 * 60_000);
  const phoneOk = await consumeRateLimit(`lead:phone:${hmac(input.phone)}`, 5, 15 * 60_000);
  const tenantOk = await consumeRateLimit(`lead:tenant:${tenantId}`, 40, 15 * 60_000);
  if (!ipOk || !phoneOk || !tenantOk) {
    throw Object.assign(new Error("RATE_LIMITED"), { status: 429 });
  }

  if (input.portfolioItemId && !profile.portfolio.some((item) => item.id === input.portfolioItemId)) {
    throw Object.assign(new Error("VALIDATION_ERROR"), { status: 400, fields: { portfolioItemId: "INVALID" } });
  }
  if (input.categoryKey && !profile.categories.some((item) => item.key === input.categoryKey)) {
    throw Object.assign(new Error("VALIDATION_ERROR"), { status: 400, fields: { categoryKey: "INVALID" } });
  }

  const category = profile.categories.find((item) => item.key === input.categoryKey);
  const project = profile.portfolio.find((item) => item.id === input.portfolioItemId);

  try {
    const created = await withTenant(tenantId, async (tx) => {
      const updated = await tx.tenant.update({
        where: { id: tenantId },
        data: { leadCounter: { increment: 1 } },
      });
      const lead = await tx.lead.create({
        data: {
          tenantId,
          number: updated.leadCounter,
          intent: input.intent,
          name: input.name,
          phone: input.phone,
          categoryKey: input.categoryKey ?? project?.categoryKey ?? null,
          categoryName: category?.name ?? project?.categoryName ?? null,
          portfolioItemId: project?.id ?? null,
          portfolioItemTitle: project?.title ?? null,
          comment: input.comment ?? null,
          budget: input.budget ?? null,
          dimensions: input.dimensions ?? null,
          preferredDate: input.preferredDate ? new Date(input.preferredDate) : null,
          utmSource: input.utmSource ?? null,
          utmMedium: input.utmMedium ?? null,
          utmCampaign: input.utmCampaign ?? null,
          utmContent: input.utmContent ?? null,
          utmTerm: input.utmTerm ?? null,
          referrer: input.referrer ?? null,
          sessionId: input.sessionId ?? null,
          locale: input.locale,
          consentAt: new Date(),
          consentVersion: "1",
          idempotencyKey,
          requestHash,
        },
      });
      await tx.leadStatusHistory.create({
        data: { tenantId, leadId: lead.id, toStatus: "NEW" },
      });
      await tx.analyticsEvent.create({
        data: {
          tenantId,
          type: "lead_submitted",
          sessionId: input.sessionId ?? lead.id,
          utmSource: input.utmSource ?? null,
          utmMedium: input.utmMedium ?? null,
          utmCampaign: input.utmCampaign ?? null,
          utmContent: input.utmContent ?? null,
          utmTerm: input.utmTerm ?? null,
          referrer: input.referrer ?? null,
          categoryKey: lead.categoryKey,
          portfolioItemId: lead.portfolioItemId,
        },
      });
      return lead;
    });
    return { id: created.id, number: created.number, replayed: false };
  } catch (error) {
    const again = await withTenant(tenantId, (tx) =>
      tx.lead.findUnique({ where: { tenantId_idempotencyKey: { tenantId, idempotencyKey } } }),
    );
    if (again && again.requestHash === requestHash) {
      return { id: again.id, number: again.number, replayed: true };
    }
    throw error;
  }
}

export type { LeadInput };
