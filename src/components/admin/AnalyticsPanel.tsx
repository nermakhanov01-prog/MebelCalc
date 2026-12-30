"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { AdminShell } from "@/components/admin/AdminShell";
import { adminFetch } from "@/lib/admin-fetch";

type Analytics = {
  visits: number;
  uniqueSessions: number;
  whatsappClicks: number;
  telegramClicks: number;
  portfolioViews: number;
  formOpens: number;
  leads: number;
  conversion: number;
  popularCategories: Record<string, number>;
  campaigns: Record<string, number>;
};

export function AnalyticsPanel() {
  const t = useTranslations("admin");
  const [data, setData] = useState<Analytics | null>(null);
  useEffect(() => {
    void adminFetch("/api/v1/admin/analytics")
      .then((r) => r.json())
      .then((json: Analytics) => setData(json));
  }, []);
  return (
    <AdminShell>
      <h1 className="text-2xl font-semibold">{t("analytics")}</h1>
      {data && (
        <div className="mt-4 space-y-3">
          <p>{t("visits")}: {data.visits}</p>
          <p>{t("sessions")}: {data.uniqueSessions}</p>
          <p>{t("conversion")}: {(data.conversion * 100).toFixed(1)}%</p>
          <p>{t("popularCategories")}: {Object.entries(data.popularCategories).map(([key, value]) => `${key} ${value}`).join(", ") || "—"}</p>
          <p>{t("campaigns")}: {Object.entries(data.campaigns).map(([key, value]) => `${key} ${value}`).join(", ") || "—"}</p>
        </div>
      )}
    </AdminShell>
  );
}
