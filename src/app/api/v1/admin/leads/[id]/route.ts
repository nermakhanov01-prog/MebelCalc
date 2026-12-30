import { NextResponse } from "next/server";
import { withTenant } from "@/server/database/tenant";
import { adminError, requireLeadUser, requireMutationOrigin } from "@/server/admin";
import { readJsonBody } from "@/server/security/http";
import { canTransition, LEAD_STATUSES, type LeadStatus } from "@/lib/lead-status";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireLeadUser();
    const { id } = await context.params;
    const lead = await withTenant(user.tenantId!, (tx) =>
      tx.lead.findFirst({
        where: { id, tenantId: user.tenantId! },
        include: {
          history: { orderBy: { createdAt: "asc" } },
          notes: { orderBy: { createdAt: "asc" } },
          followups: { orderBy: { dueAt: "asc" } },
        },
      }),
    );
    if (!lead) throw Object.assign(new Error("NOT_FOUND"), { status: 404 });
    const members = await withTenant(user.tenantId!, (tx) =>
      tx.tenantMembership.findMany({
        where: { tenantId: user.tenantId!, archivedAt: null },
        select: { id: true, displayName: true, role: true },
      }),
    );
    return NextResponse.json({
      lead: {
        id: lead.id,
        number: lead.number,
        name: lead.name,
        phone: lead.phone,
        status: lead.status,
        intent: lead.intent,
        categoryName: lead.categoryName,
        portfolioItemTitle: lead.portfolioItemTitle,
        comment: lead.comment,
        budget: lead.budget,
        dimensions: lead.dimensions,
        preferredDate: lead.preferredDate,
        utmSource: lead.utmSource,
        createdAt: lead.createdAt,
        managerId: lead.managerId,
        history: lead.history.map((item) => ({
          id: item.id,
          fromStatus: item.fromStatus,
          toStatus: item.toStatus,
          createdAt: item.createdAt,
        })),
        notes: lead.notes.map((item) => ({ id: item.id, text: item.text, createdAt: item.createdAt })),
        followups: lead.followups.map((item) => ({ id: item.id, dueAt: item.dueAt })),
      },
      members,
    });
  } catch (error) {
    return adminError(error);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    requireMutationOrigin(request);
    const user = await requireLeadUser();
    const { id } = await context.params;
    const body = (await readJsonBody(request)) as {
      status?: string;
      managerId?: string | null;
      note?: string;
      followupAt?: string | null;
    };
    const updated = await withTenant(user.tenantId!, async (tx) => {
      const lead = await tx.lead.findFirst({ where: { id, tenantId: user.tenantId! } });
      if (!lead) throw Object.assign(new Error("NOT_FOUND"), { status: 404 });
      if (body.status) {
        if (!LEAD_STATUSES.includes(body.status as LeadStatus) || !canTransition(lead.status, body.status as LeadStatus)) {
          throw Object.assign(new Error("VALIDATION_ERROR"), { status: 400 });
        }
        await tx.lead.update({ where: { id: lead.id }, data: { status: body.status as LeadStatus } });
        await tx.leadStatusHistory.create({
          data: { tenantId: user.tenantId!, leadId: lead.id, fromStatus: lead.status, toStatus: body.status as LeadStatus, actorId: user.userId },
        });
      }
      if (body.managerId !== undefined) {
        if (body.managerId) {
          const member = await tx.tenantMembership.findFirst({
            where: { id: body.managerId, tenantId: user.tenantId!, archivedAt: null },
          });
          if (!member) throw Object.assign(new Error("VALIDATION_ERROR"), { status: 400 });
        }
        await tx.lead.update({ where: { id: lead.id }, data: { managerId: body.managerId } });
      }
      if (body.note?.trim()) {
        await tx.leadNote.create({
          data: { tenantId: user.tenantId!, leadId: lead.id, authorId: user.userId, text: body.note.trim().slice(0, 2000) },
        });
      }
      if (body.followupAt) {
        const dueAt = new Date(body.followupAt);
        if (Number.isNaN(dueAt.getTime())) throw Object.assign(new Error("VALIDATION_ERROR"), { status: 400 });
        await tx.leadFollowup.create({
          data: { tenantId: user.tenantId!, leadId: lead.id, dueAt, assigneeId: body.managerId ?? lead.managerId },
        });
      }
      await tx.auditLog.create({
        data: { tenantId: user.tenantId, actorId: user.userId, action: "lead.update", entity: "lead", entityId: lead.id },
      });
      return tx.lead.findFirst({
        where: { id: lead.id },
        include: { history: true, notes: true, followups: true },
      });
    });
    if (!updated) throw Object.assign(new Error("NOT_FOUND"), { status: 404 });
    return NextResponse.json({
      lead: {
        id: updated.id,
        number: updated.number,
        name: updated.name,
        phone: updated.phone,
        status: updated.status,
        intent: updated.intent,
        categoryName: updated.categoryName,
        portfolioItemTitle: updated.portfolioItemTitle,
        comment: updated.comment,
        utmSource: updated.utmSource,
        createdAt: updated.createdAt,
        managerId: updated.managerId,
        history: updated.history,
        notes: updated.notes,
        followups: updated.followups,
      },
    });
  } catch (error) {
    return adminError(error);
  }
}
