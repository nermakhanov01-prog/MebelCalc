import "server-only";
import { canEditProfile, canManageLeads, requireUser, type SessionUser } from "@/server/auth/session";
import { assertSameOrigin, jsonError } from "@/server/security/http";

export async function requireTenantUser(): Promise<SessionUser> {
  const user = await requireUser();
  if (!user.tenantId) {
    throw Object.assign(new Error("FORBIDDEN"), { status: 403 });
  }
  return user;
}

export async function requireLeadUser(): Promise<SessionUser> {
  const user = await requireTenantUser();
  if (!canManageLeads(user)) throw Object.assign(new Error("FORBIDDEN"), { status: 403 });
  return user;
}

export async function requireProfileEditor(): Promise<SessionUser> {
  const user = await requireTenantUser();
  if (!canEditProfile(user)) throw Object.assign(new Error("FORBIDDEN"), { status: 403 });
  return user;
}

export async function requirePlatformAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (!user.isPlatformAdmin) throw Object.assign(new Error("FORBIDDEN"), { status: 403 });
  return user;
}

export function requireMutationOrigin(request: Request): void {
  if (!assertSameOrigin(request)) {
    throw Object.assign(new Error("CSRF"), { status: 403 });
  }
}

export function adminError(error: unknown) {
  const err = error as { status?: number; message?: string; fields?: Record<string, string> };
  return jsonError(err.message ?? "INTERNAL", err.status ?? 500, err.fields);
}
