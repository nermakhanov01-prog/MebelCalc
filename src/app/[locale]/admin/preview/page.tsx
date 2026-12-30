import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { MobileProfileLayout } from "@/components/profile/MobileProfileLayout";
import { PublicProfileApp } from "@/components/profile/PublicProfileApp";
import { requirePageUser } from "@/server/auth/guard";
import { loadDraftProfile } from "@/server/services/profile";

export const metadata = { robots: { index: false, follow: false } };

export default async function AdminPreviewPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePageUser(locale);
  if (!user.tenantId) notFound();
  const profile = await loadDraftProfile(user.tenantId, locale);
  if (!profile) notFound();
  return (
    <MobileProfileLayout>
      <PublicProfileApp profile={profile} preview />
    </MobileProfileLayout>
  );
}
