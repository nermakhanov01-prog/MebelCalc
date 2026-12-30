import { LeadsManager } from "@/components/admin/LeadsManager";
import { requirePageUser } from "@/server/auth/guard";

export default async function AdminLeadsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  await requirePageUser(locale);
  return <LeadsManager />;
}
