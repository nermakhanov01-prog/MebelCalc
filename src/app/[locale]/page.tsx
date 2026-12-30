import { getTranslations, setRequestLocale } from "next-intl/server";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("meta");
  return (
    <main className="mx-auto flex min-h-dvh max-w-[440px] items-center px-5">
      <div>
        <h1 className="text-2xl font-semibold">{t("siteName")}</h1>
        <p className="mt-2 text-[var(--muted-foreground)]">MebelCalc</p>
      </div>
    </main>
  );
}
