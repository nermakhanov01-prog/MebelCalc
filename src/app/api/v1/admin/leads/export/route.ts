import { NextResponse } from "next/server";
import { withTenant } from "@/server/database/tenant";
import { adminError, requireLeadUser } from "@/server/admin";
import { csvEscape } from "@/lib/csv";

export async function GET() {
  try {
    const user = await requireLeadUser();
    const leads = await withTenant(user.tenantId!, (tx) =>
      tx.lead.findMany({ where: { tenantId: user.tenantId! }, orderBy: { createdAt: "desc" }, take: 5000 }),
    );
    const header = ["number", "name", "phone", "status", "intent", "category", "project", "comment", "source", "createdAt"];
    const rows = leads.map((lead) =>
      [
        String(lead.number),
        lead.name,
        lead.phone,
        lead.status,
        lead.intent,
        lead.categoryName ?? "",
        lead.portfolioItemTitle ?? "",
        lead.comment ?? "",
        lead.utmSource ?? "",
        lead.createdAt.toISOString(),
      ]
        .map(csvEscape)
        .join(","),
    );
    const csv = `\uFEFF${header.join(",")}\n${rows.join("\n")}`;
    return new NextResponse(csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": "attachment; filename=leads.csv",
      },
    });
  } catch (error) {
    return adminError(error);
  }
}
