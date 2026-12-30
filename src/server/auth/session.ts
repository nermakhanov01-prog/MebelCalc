import "server-only";
import { cookies } from "next/headers";
import { getPrisma } from "@/server/database/client";
import { randomToken, sha256 } from "@/server/security/crypto";
import { isProduction } from "@/config/env";

export const SESSION_COOKIE = "mebelcalc_session";
const SLIDING_MS = 1000 * 60 * 60 * 12;
const ABSOLUTE_MS = 1000 * 60 * 60 * 24 * 7;

export type SessionUser = {
  sessionId: string;
  userId: string;
  email: string;
  isPlatformAdmin: boolean;
  tenantId: string | null;
  role: "OWNER" | "MANAGER" | "PLATFORM_ADMIN" | null;
  permissions: Record<string, boolean>;
  csrfSecret: string;
};

export async function createSession(userId: string, tenantId: string | null): Promise<{ token: string; csrfSecret: string }> {
  const token = randomToken();
  const csrfSecret = randomToken(16);
  const now = Date.now();
  await getPrisma().session.create({
    data: {
      tokenHash: sha256(token),
      userId,
      activeTenantId: tenantId,
      csrfSecret,
      expiresAt: new Date(now + SLIDING_MS),
      absoluteExpiresAt: new Date(now + ABSOLUTE_MS),
    },
  });
  return { token, csrfSecret };
}

export async function setSessionCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction(),
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const prisma = getPrisma();
  const session = await prisma.session.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: true },
  });
  if (!session || session.revokedAt || session.expiresAt < new Date() || session.absoluteExpiresAt < new Date()) {
    return null;
  }
  if (session.user.disabledAt) return null;
  await prisma.session.update({
    where: { id: session.id },
    data: { expiresAt: new Date(Math.min(Date.now() + SLIDING_MS, session.absoluteExpiresAt.getTime())) },
  });
  let role: SessionUser["role"] = session.user.isPlatformAdmin ? "PLATFORM_ADMIN" : null;
  let permissions: Record<string, boolean> = {};
  if (session.activeTenantId) {
    const memberships = await prisma.$queryRaw<Array<{ tenant_id: string; role: "OWNER" | "MANAGER"; permissions: Record<string, boolean>; archived_at: Date | null }>>`
      SELECT tenant_id, role, permissions, archived_at FROM lookup_user_memberships(${session.userId}::uuid)
    `;
    const membership = memberships.find((item) => item.tenant_id === session.activeTenantId);
    if (!membership || membership.archived_at) {
      if (!session.user.isPlatformAdmin) return null;
    } else {
      role = membership.role;
      permissions = membership.permissions ?? {};
    }
  }
  return {
    sessionId: session.id,
    userId: session.userId,
    email: session.user.email,
    isPlatformAdmin: session.user.isPlatformAdmin,
    tenantId: session.activeTenantId,
    role,
    permissions,
    csrfSecret: session.csrfSecret,
  };
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    throw Object.assign(new Error("UNAUTHORIZED"), { status: 401 });
  }
  return user;
}

export function canManageLeads(user: SessionUser): boolean {
  return user.role === "OWNER" || user.role === "MANAGER" || user.permissions.leads === true;
}

export function canEditProfile(user: SessionUser): boolean {
  return user.role === "OWNER";
}
