import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getPrisma } from "@/server/database/client";
import { SESSION_COOKIE, clearSessionCookie } from "@/server/auth/session";
import { sha256 } from "@/server/security/crypto";
import { assertSameOrigin, jsonError } from "@/server/security/http";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return jsonError("CSRF", 403);
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) {
    await getPrisma().session.updateMany({ where: { tokenHash: sha256(token) }, data: { revokedAt: new Date() } });
  }
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
