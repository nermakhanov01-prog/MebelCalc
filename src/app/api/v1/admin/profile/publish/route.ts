import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { withTenant } from "@/server/database/tenant";
import { adminError, requireMutationOrigin, requireProfileEditor } from "@/server/admin";
import { readJsonBody } from "@/server/security/http";
import { draftContentSchema } from "@/schemas/profile";
import type { DraftContent } from "@/types/profile";

export async function POST(request: Request) {
  try {
    requireMutationOrigin(request);
    const user = await requireProfileEditor();
    const body = (await readJsonBody(request)) as { revision?: number };
    const result = await withTenant(user.tenantId!, async (tx) => {
      const profile = await tx.businessProfile.findUnique({
        where: { tenantId: user.tenantId! },
        include: { draft: true, versions: { orderBy: { version: "desc" }, take: 1 } },
      });
      if (!profile?.draft) throw Object.assign(new Error("NOT_FOUND"), { status: 404 });
      if (body.revision !== profile.draft.revision) throw Object.assign(new Error("CONFLICT"), { status: 409 });
      const parsed = draftContentSchema.safeParse(profile.draft.content);
      if (!parsed.success) throw Object.assign(new Error("VALIDATION_ERROR"), { status: 400 });
      const draft = parsed.data as DraftContent;
      if (!draft.privacyPolicy?.ru) throw Object.assign(new Error("VALIDATION_ERROR"), { status: 400 });
      const categories = await tx.portfolioCategory.findMany({ where: { tenantId: user.tenantId!, archivedAt: null } });
      const items = await tx.portfolioItem.findMany({
        where: { tenantId: user.tenantId!, archivedAt: null },
        include: { images: { include: { media: true } }, category: true },
      });
      const media = await tx.mediaAsset.findMany({ where: { tenantId: user.tenantId! } });
      const snapshot = {
        ...draft,
        categories: categories.map((item) => ({ key: item.key, name: item.name })),
        portfolio: items.map((item) => ({
          id: item.id,
          categoryKey: item.category.key,
          title: item.title,
          summary: item.summary,
          material: item.material,
          dimensions: item.dimensions ?? undefined,
          priceFrom: item.priceFrom ?? undefined,
          priceTo: item.priceTo ?? undefined,
          currency: item.currency,
          leadTime: item.leadTime ?? undefined,
          isDemo: item.isDemo,
          images: item.images.map((image) => ({
            key: image.media.storageKey,
            alt: image.alt,
            width: image.media.width,
            height: image.media.height,
          })),
        })),
        media: Object.fromEntries(media.map((asset) => [asset.id, asset.storageKey])),
      };
      const version = await tx.profileVersion.create({
        data: {
          tenantId: user.tenantId!,
          profileId: profile.id,
          version: (profile.versions[0]?.version ?? 0) + 1,
          snapshot,
          publishedBy: user.userId,
        },
      });
      await tx.businessProfile.update({
        where: { id: profile.id },
        data: { publishedVersionId: version.id, isPublic: true },
      });
      await tx.auditLog.create({
        data: { tenantId: user.tenantId, actorId: user.userId, action: "profile.publish", entity: "profile", entityId: profile.id },
      });
      const tenant = await tx.tenant.findUnique({ where: { id: user.tenantId! } });
      return { version, slug: tenant?.slug ?? "" };
    });
    if (result.slug) revalidateTag(`profile:${result.slug}`, { expire: 0 });
    return NextResponse.json({ version: result.version.version });
  } catch (error) {
    return adminError(error);
  }
}
