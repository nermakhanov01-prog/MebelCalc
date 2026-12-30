import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { MobileProfileLayout } from "@/components/profile/MobileProfileLayout";
import { loadPublishedProfile } from "@/server/services/profile";

export default async function PrivacyPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const profile = await loadPublishedProfile(slug, locale);
  if (!profile) notFound();
  const t = await getTranslations("privacy");
  return (
    <MobileProfileLayout>
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="mt-4 whitespace-pre-wrap leading-6">{profile.privacyPolicy}</p>
    </MobileProfileLayout>
  );
}
