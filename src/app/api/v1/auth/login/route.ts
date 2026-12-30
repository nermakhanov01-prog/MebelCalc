import { NextResponse } from "next/server";
import { getPrisma } from "@/server/database/client";
import { verifyPassword } from "@/server/security/crypto";
import { createSession, setSessionCookie } from "@/server/auth/session";
import { assertSameOrigin, clientIp, jsonError, readJsonBody } from "@/server/security/http";
import { consumeRateLimit } from "@/server/security/rate-limit";
import { hmac } from "@/server/security/crypto";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return jsonError("CSRF", 403);
  const body = (await readJsonBody(request)) as { email?: string; password?: string };
  const email = body.email?.trim().toLowerCase() ?? "";
  const password = body.password ?? "";
  const ipOk = await consumeRateLimit(`login:ip:${hmac(clientIp(request))}`, 20, 15 * 60_000);
  const accOk = await consumeRateLimit(`login:acc:${hmac(email)}`, 8, 15 * 60_000);
  if (!ipOk || !accOk) return jsonError("RATE_LIMITED", 429);
  const user = await getPrisma().user.findUnique({ where: { email } });
  if (!user?.passwordHash || !(await verifyPassword(password, user.passwordHash))) {
    return jsonError("UNAUTHORIZED", 401);
  }
  const memberships = await getPrisma().$queryRaw<Array<{ tenant_id: string; archived_at: Date | null }>>`
    SELECT tenant_id, archived_at FROM lookup_user_memberships(${user.id}::uuid)
  `;
  const tenantId = memberships.find((item) => !item.archived_at)?.tenant_id ?? null;
  const session = await createSession(user.id, tenantId);
  await setSessionCookie(session.token);
  return NextResponse.json({ ok: true, csrf: session.csrfSecret });
}
