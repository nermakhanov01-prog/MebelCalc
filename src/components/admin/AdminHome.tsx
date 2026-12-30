"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { AdminShell } from "@/components/admin/AdminShell";
import { adminFetch } from "@/lib/admin-fetch";

type Lead = { id: string; number: number; name: string; phone: string; status: string };
type Analytics = {
  visits: number;
  uniqueSessions: number;
  whatsappClicks: number;
  telegramClicks: number;
  portfolioViews: number;
  formOpens: number;
  leads: number;
  conversion: number;
};

export function AdminHome() {
  const t = useTranslations("admin");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);

  useEffect(() => {
    void adminFetch("/api/v1/admin/leads")
      .then((r) => r.json())
      .then((json: { items?: Lead[] }) => setLeads(json.items ?? []));
    void adminFetch("/api/v1/admin/analytics")
      .then((r) => r.json())
      .then((json: Analytics) => setAnalytics(json));
  }, []);

  return (
    <AdminShell>
      <h1 className="text-2xl font-semibold">{t("dashboard")}</h1>
      {analytics && (
        <section className="mt-6 grid gap-3 md:grid-cols-3">
          <div className="rounded-2xl bg-[var(--surface)] p-4">{t("visits")}: {analytics.visits}</div>
          <div className="rounded-2xl bg-[var(--surface)] p-4">{t("sessions")}: {analytics.uniqueSessions}</div>
          <div className="rounded-2xl bg-[var(--surface)] p-4">{t("whatsappClicks")}: {analytics.whatsappClicks}</div>
          <div className="rounded-2xl bg-[var(--surface)] p-4">{t("telegramClicks")}: {analytics.telegramClicks}</div>
          <div className="rounded-2xl bg-[var(--surface)] p-4">{t("portfolioViews")}: {analytics.portfolioViews}</div>
          <div className="rounded-2xl bg-[var(--surface)] p-4">{t("formOpens")}: {analytics.formOpens}</div>
          <div className="rounded-2xl bg-[var(--surface)] p-4">{t("leads")}: {analytics.leads}</div>
          <div className="rounded-2xl bg-[var(--surface)] p-4">{t("conversion")}: {(analytics.conversion * 100).toFixed(1)}%</div>
        </section>
      )}
      <section className="mt-8">
        <h2 className="text-xl font-semibold">{t("leads")}</h2>
        <ul className="mt-3 space-y-2">
          {leads.map((lead) => (
            <li key={lead.id} className="rounded-xl bg-[var(--surface)] p-3">
              #{lead.number} {lead.name} {lead.phone} — {lead.status}
            </li>
          ))}
        </ul>
      </section>
    </AdminShell>
  );
}
