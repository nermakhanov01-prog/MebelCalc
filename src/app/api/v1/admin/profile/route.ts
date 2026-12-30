import { NextResponse } from "next/server";
import { withTenant } from "@/server/database/tenant";
import { adminError, requireMutationOrigin, requireProfileEditor } from "@/server/admin";
import { readJsonBody } from "@/server/security/http";
import { draftContentSchema } from "@/schemas/profile";
import type { DraftContent } from "@/types/profile";

export async function GET() {
  try {
    const user = await requireProfileEditor();
    const data = await withTenant(user.tenantId!, async (tx) => {
      const tenant = await tx.tenant.findUnique({ where: { id: user.tenantId! } });
      const profile = await tx.businessProfile.findUnique({
        where: { tenantId: user.tenantId! },
        include: { draft: true, versions: { orderBy: { version: "desc" }, take: 8 } },
      });
      return {
        slug: tenant?.slug ?? "",
        isPublic: profile?.isPublic ?? false,
        leadRetentionDays: tenant?.leadRetentionDays ?? 365,
        tenantStatus: tenant?.status ?? "ACTIVE",
        draft: profile?.draft ?? null,
        versions: (profile?.versions ?? []).map((item) => ({
          version: item.version,
          publishedAt: item.publishedAt,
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
    const body = (await readJsonBody(request, 200_000)) as { revision?: number; content?: unknown };
    const parsed = draftContentSchema.safeParse(body.content);
    if (!parsed.success) {
      throw Object.assign(new Error("VALIDATION_ERROR"), { status: 400 });
    }
    const updated = await withTenant(user.tenantId!, async (tx) => {
      const profile = await tx.businessProfile.findUnique({ where: { tenantId: user.tenantId! }, include: { draft: true } });
      if (!profile?.draft) throw Object.assign(new Error("NOT_FOUND"), { status: 404 });
      if (body.revision !== profile.draft.revision) throw Object.assign(new Error("CONFLICT"), { status: 409 });
      const content = parsed.data as DraftContent;
      const draft = await tx.profileDraft.update({
        where: { id: profile.draft.id },
        data: { content, revision: { increment: 1 } },
      });
      await tx.brandingSettings.updateMany({
        where: { tenantId: user.tenantId! },
        data: {
          accentColor: content.branding.accentColor,
          defaultTheme: content.branding.defaultTheme,
          logoShape: content.branding.logoShape,
          logoMediaId: content.branding.logoMediaId ?? null,
        },
      });
      await tx.auditLog.create({
        data: { tenantId: user.tenantId, actorId: user.userId, action: "profile.draft.update", entity: "profile", entityId: profile.id },
      });
      return draft;
    });
    return NextResponse.json(updated);
  } catch (error) {
    return adminError(error);
  }
}
