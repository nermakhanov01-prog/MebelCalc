import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { MobileProfileLayout } from "@/components/profile/MobileProfileLayout";
import { PublicProfileApp } from "@/components/profile/PublicProfileApp";
import { loadPublishedProfile } from "@/server/services/profile";
import { getEnv } from "@/config/env";

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const profile = await loadPublishedProfile(slug, locale);
  if (!profile) return { title: "MebelCalc" };
  const url = `${getEnv().APP_PUBLIC_URL}/${locale}/p/${slug}`;
  const image = profile.offer.imageKey ? `${getEnv().APP_PUBLIC_URL}/media/${profile.offer.imageKey}` : undefined;
  return {
    title: profile.seo.title,
    description: profile.seo.description,
    alternates: { canonical: url },
    openGraph: { title: profile.seo.title, description: profile.seo.description, url, images: image ? [{ url: image }] : undefined },
    twitter: { card: "summary_large_image", title: profile.seo.title, description: profile.seo.description, images: image ? [image] : undefined },
  };
}

export default async function PublicProfilePage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const profile = await loadPublishedProfile(slug, locale);
  if (!profile) notFound();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: profile.name,
    description: profile.description,
    url: `${getEnv().APP_PUBLIC_URL}/${locale}/p/${slug}`,
    address: profile.city ? { "@type": "PostalAddress", addressLocality: profile.city } : undefined,
    telephone: profile.phone,
  };
  return (
    <MobileProfileLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replaceAll("<", "\\u003c") }} />
      <PublicProfileApp profile={profile} />
    </MobileProfileLayout>
  );
}
