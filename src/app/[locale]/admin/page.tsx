import { redirect } from "next/navigation";
import { AdminHome } from "@/components/admin/AdminHome";
import { requirePageUser } from "@/server/auth/guard";

export default async function AdminPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const user = await requirePageUser(locale);
  if (user.isPlatformAdmin && !user.tenantId) redirect(`/${locale}/admin/platform`);
  return <AdminHome />;
}
