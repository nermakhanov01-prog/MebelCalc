import { NextResponse } from "next/server";
import { getAnalytics } from "@/server/services/analytics";
import { adminError, requireTenantUser } from "@/server/admin";

export async function GET() {
  try {
    const user = await requireTenantUser();
    if (user.role !== "OWNER" && user.role !== "MANAGER" && user.permissions.analytics !== true) {
      throw Object.assign(new Error("FORBIDDEN"), { status: 403 });
    }
    const to = new Date();
    const from = new Date(to.getTime() - 30 * 24 * 60 * 60_000);
    return NextResponse.json(await getAnalytics(user.tenantId!, from, to));
  } catch (error) {
    return adminError(error);
  }
}
