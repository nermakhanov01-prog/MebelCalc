import { NextResponse } from "next/server";
import { withTenant } from "@/server/database/tenant";
import { adminError, requireLeadUser } from "@/server/admin";

export async function GET(request: Request) {
  try {
    const user = await requireLeadUser();
    const url = new URL(request.url);
    const q = url.searchParams.get("q") ?? "";
    const status = url.searchParams.get("status");
    const leads = await withTenant(user.tenantId!, (tx) =>
      tx.lead.findMany({
        where: {
          tenantId: user.tenantId!,
          ...(status ? { status: status as never } : {}),
          ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] } : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
    );
    return NextResponse.json({
      items: leads.map((lead) => ({
        id: lead.id,
        number: lead.number,
        name: lead.name,
        phone: lead.phone,
        status: lead.status,
        intent: lead.intent,
        categoryName: lead.categoryName,
        portfolioItemTitle: lead.portfolioItemTitle,
        comment: lead.comment,
        utmSource: lead.utmSource,
        createdAt: lead.createdAt,
        managerId: lead.managerId,
      })),
    });
  } catch (error) {
    return adminError(error);
  }
}
