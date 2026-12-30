import { NextResponse } from "next/server";
import { getSessionUser } from "@/server/auth/session";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: { code: "UNAUTHORIZED" } }, { status: 401 });
  return NextResponse.json({
    email: user.email,
    role: user.role,
    tenantId: user.tenantId,
    isPlatformAdmin: user.isPlatformAdmin,
    csrf: user.csrfSecret,
  });
}
