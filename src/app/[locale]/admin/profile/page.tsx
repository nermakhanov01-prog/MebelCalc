import { ProfileEditor } from "@/components/admin/ProfileEditor";
import { requirePageUser } from "@/server/auth/guard";

export default async function AdminProfilePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  await requirePageUser(locale);
  return <ProfileEditor />;
}
