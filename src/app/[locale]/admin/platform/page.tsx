import { redirect } from "next/navigation";
import { PlatformPanel } from "@/components/admin/PlatformPanel";
import { requirePageUser } from "@/server/auth/guard";

export default async function AdminPlatformPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const user = await requirePageUser(locale);
  if (!user.isPlatformAdmin) redirect(`/${locale}/admin`);
  return <PlatformPanel />;
}
