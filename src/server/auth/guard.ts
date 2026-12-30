import "server-only";
import { redirect } from "next/navigation";
import { getSessionUser, type SessionUser } from "@/server/auth/session";

export async function requirePageUser(locale: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/${locale}/admin/login`);
  return user;
}
