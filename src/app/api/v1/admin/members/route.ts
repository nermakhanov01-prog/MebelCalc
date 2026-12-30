import { NextResponse } from "next/server";
import { withTenant } from "@/server/database/tenant";
import { getPrisma } from "@/server/database/client";
import { adminError, requireMutationOrigin, requireProfileEditor } from "@/server/admin";
import { readJsonBody } from "@/server/security/http";
import { hashPassword } from "@/server/security/crypto";

export async function POST(request: Request) {
  try {
    requireMutationOrigin(request);
    const user = await requireProfileEditor();
    const body = (await readJsonBody(request)) as { email?: string; password?: string; displayName?: string };
    const email = body.email?.trim().toLowerCase() ?? "";
    if (!email.includes("@") || !body.password || body.password.length < 10) {
      throw Object.assign(new Error("VALIDATION_ERROR"), { status: 400 });
    }
    const passwordHash = await hashPassword(body.password);
    const prisma = getPrisma();
    const existing = await prisma.user.findUnique({ where: { email } });
    const account =
      existing ??
      (await prisma.user.create({
        data: { email, passwordHash },
      }));
    const member = await withTenant(user.tenantId!, (tx) =>
      tx.tenantMembership.create({
        data: {
          tenantId: user.tenantId!,
          userId: account.id,
          role: "MANAGER",
          displayName: body.displayName?.trim() || email,
          permissions: { leads: true, analytics: true },
        },
      }),
    );
    return NextResponse.json({ id: member.id }, { status: 201 });
  } catch (error) {
    return adminError(error);
  }
}
