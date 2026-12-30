import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { withTenant } from "@/server/database/tenant";
import { adminError, requireMutationOrigin, requireProfileEditor } from "@/server/admin";
import { readJsonBody } from "@/server/security/http";

export async function GET() {
  try {
    const user = await requireProfileEditor();
    const data = await withTenant(user.tenantId!, async (tx) => {
      const tenant = await tx.tenant.findUnique({ where: { id: user.tenantId! } });
      const profile = await tx.businessProfile.findUnique({ where: { tenantId: user.tenantId! } });
      const members = await tx.tenantMembership.findMany({
        where: { tenantId: user.tenantId!, archivedAt: null },
        include: { user: { select: { email: true } } },
      });
      return {
        slug: tenant?.slug,
        status: tenant?.status,
        leadRetentionDays: tenant?.leadRetentionDays,
        isPublic: profile?.isPublic ?? false,
        members: members.map((item) => ({
          id: item.id,
          role: item.role,
          displayName: item.displayName,
          email: item.user.email,
        })),
      };
    });
    return NextResponse.json(data);
  } catch (error) {
    return adminError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    requireMutationOrigin(request);
    const user = await requireProfileEditor();
    const body = (await readJsonBody(request)) as { leadRetentionDays?: number; isPublic?: boolean };
    const slug = await withTenant(user.tenantId!, async (tx) => {
      const tenant = await tx.tenant.findUnique({ where: { id: user.tenantId! } });
      if (!tenant) throw Object.assign(new Error("NOT_FOUND"), { status: 404 });
      if (typeof body.leadRetentionDays === "number") {
        const days = Math.min(3650, Math.max(30, Math.round(body.leadRetentionDays)));
        await tx.tenant.update({ where: { id: tenant.id }, data: { leadRetentionDays: days } });
      }
      if (typeof body.isPublic === "boolean") {
        await tx.businessProfile.update({ where: { tenantId: tenant.id }, data: { isPublic: body.isPublic } });
      }
      await tx.auditLog.create({
        data: { tenantId: user.tenantId, actorId: user.userId, action: "settings.update", entity: "tenant", entityId: tenant.id },
      });
      return tenant.slug;
    });
    revalidateTag(`profile:${slug}`, { expire: 0 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return adminError(error);
  }
}
