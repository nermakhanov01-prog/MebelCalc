"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";

export function AdminShell({
  children,
  platform,
}: {
  children: ReactNode;
  platform?: boolean;
}) {
  const t = useTranslations("admin");
  const router = useRouter();
  return (
    <main className="mx-auto min-h-dvh max-w-5xl px-5 py-8">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-[var(--muted-foreground)]">MebelCalc</p>
        <button
          className="h-11 rounded-lg border px-4"
          onClick={async () => {
            await fetch("/api/v1/auth/logout", { method: "POST" });
            router.push("/admin/login");
            router.refresh();
          }}
        >
          {t("signOut")}
        </button>
      </div>
      <nav className="mt-4 flex flex-wrap gap-3 text-sm">
        {platform ? (
          <Link href="/admin/platform">{t("platform")}</Link>
        ) : (
          <>
            <Link href="/admin">{t("dashboard")}</Link>
            <Link href="/admin/profile">{t("profile")}</Link>
            <Link href="/admin/portfolio">{t("portfolio")}</Link>
            <Link href="/admin/leads">{t("leads")}</Link>
            <Link href="/admin/analytics">{t("analytics")}</Link>
            <Link href="/admin/settings">{t("settings")}</Link>
            <Link href="/admin/preview">{t("preview")}</Link>
          </>
        )}
      </nav>
      <div className="mt-6">{children}</div>
    </main>
  );
}
