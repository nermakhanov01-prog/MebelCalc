import { NextResponse } from "next/server";
import { withTenant } from "@/server/database/tenant";
import { adminError, requireMutationOrigin, requireProfileEditor } from "@/server/admin";
import { readJsonBody } from "@/server/security/http";
import type { LocalizedText } from "@/lib/locale-text";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    requireMutationOrigin(request);
    const user = await requireProfileEditor();
    const { id } = await context.params;
    const body = (await readJsonBody(request)) as {
      title?: LocalizedText;
      summary?: LocalizedText;
      material?: LocalizedText;
      archived?: boolean;
      mediaId?: string;
    };
    const updated = await withTenant(user.tenantId!, async (tx) => {
      const item = await tx.portfolioItem.findFirst({ where: { id, tenantId: user.tenantId! } });
      if (!item) throw Object.assign(new Error("NOT_FOUND"), { status: 404 });
      const next = await tx.portfolioItem.update({
        where: { id: item.id },
        data: {
          title: body.title ?? undefined,
          summary: body.summary ?? undefined,
          material: body.material ?? undefined,
          archivedAt: body.archived ? new Date() : undefined,
        },
      });
      if (body.mediaId) {
        const media = await tx.mediaAsset.findFirst({ where: { id: body.mediaId, tenantId: user.tenantId! } });
        if (!media) throw Object.assign(new Error("NOT_FOUND"), { status: 404 });
        await tx.portfolioImage.create({
          data: { tenantId: user.tenantId!, itemId: item.id, mediaId: media.id, sortOrder: 99, alt: body.title ?? (item.title as LocalizedText) },
        });
      }
      await tx.auditLog.create({
        data: { tenantId: user.tenantId, actorId: user.userId, action: "portfolio.update", entity: "portfolio", entityId: item.id },
      });
      return next;
    });
    return NextResponse.json(updated);
  } catch (error) {
    return adminError(error);
  }
}
