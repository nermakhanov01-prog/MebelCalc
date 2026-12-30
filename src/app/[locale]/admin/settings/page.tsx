import { SettingsPanel } from "@/components/admin/SettingsPanel";
import { requirePageUser } from "@/server/auth/guard";

export default async function AdminSettingsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  await requirePageUser(locale);
  return <SettingsPanel />;
}
