import { NextResponse } from "next/server";
import { withTenant } from "@/server/database/tenant";
import { adminError, requireMutationOrigin, requireProfileEditor } from "@/server/admin";
import { readJsonBody } from "@/server/security/http";
import type { LocalizedText } from "@/lib/locale-text";

export async function GET() {
  try {
    const user = await requireProfileEditor();
    const data = await withTenant(user.tenantId!, async (tx) => {
      const categories = await tx.portfolioCategory.findMany({
        where: { tenantId: user.tenantId!, archivedAt: null },
        orderBy: { sortOrder: "asc" },
      });
      const items = await tx.portfolioItem.findMany({
        where: { tenantId: user.tenantId!, archivedAt: null },
        include: { images: { include: { media: true }, orderBy: { sortOrder: "asc" } }, category: true },
        orderBy: { sortOrder: "asc" },
      });
      return { categories, items };
    });
    return NextResponse.json(data);
  } catch (error) {
    return adminError(error);
  }
}

export async function POST(request: Request) {
  try {
    requireMutationOrigin(request);
    const user = await requireProfileEditor();
    const body = (await readJsonBody(request)) as {
      kind?: "category" | "item";
      key?: string;
      name?: LocalizedText;
      categoryId?: string;
      title?: LocalizedText;
      summary?: LocalizedText;
      material?: LocalizedText;
      mediaId?: string;
    };
    const created = await withTenant(user.tenantId!, async (tx) => {
      if (body.kind === "category") {
        const key = (body.key ?? "").trim().toLowerCase();
        if (!/^[a-z0-9-]{2,40}$/.test(key) || !body.name?.ru) throw Object.assign(new Error("VALIDATION_ERROR"), { status: 400 });
        const count = await tx.portfolioCategory.count({ where: { tenantId: user.tenantId! } });
        return tx.portfolioCategory.create({
          data: { tenantId: user.tenantId!, key, name: body.name, sortOrder: count + 1 },
        });
      }
      if (!body.categoryId || !body.title?.ru) throw Object.assign(new Error("VALIDATION_ERROR"), { status: 400 });
      const category = await tx.portfolioCategory.findFirst({
        where: { id: body.categoryId, tenantId: user.tenantId!, archivedAt: null },
      });
      if (!category) throw Object.assign(new Error("NOT_FOUND"), { status: 404 });
      const count = await tx.portfolioItem.count({ where: { tenantId: user.tenantId! } });
      const item = await tx.portfolioItem.create({
        data: {
          tenantId: user.tenantId!,
          categoryId: category.id,
          title: body.title,
          summary: body.summary ?? { ru: "" },
          material: body.material ?? { ru: "" },
          sortOrder: count + 1,
        },
      });
      if (body.mediaId) {
        const media = await tx.mediaAsset.findFirst({ where: { id: body.mediaId, tenantId: user.tenantId! } });
        if (!media) throw Object.assign(new Error("NOT_FOUND"), { status: 404 });
        await tx.portfolioImage.create({
          data: {
            tenantId: user.tenantId!,
            itemId: item.id,
            mediaId: media.id,
            sortOrder: 1,
            alt: body.title,
          },
        });
      }
      await tx.auditLog.create({
        data: { tenantId: user.tenantId, actorId: user.userId, action: "portfolio.create", entity: "portfolio", entityId: item.id },
      });
      return item;
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return adminError(error);
  }
}
