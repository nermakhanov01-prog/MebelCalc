"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { AdminShell } from "@/components/admin/AdminShell";
import { adminFetch } from "@/lib/admin-fetch";
import { LEAD_STATUSES, canTransition, type LeadStatus } from "@/lib/lead-status";
import { buildWhatsAppUrl } from "@/lib/contacts";

type Lead = {
  id: string;
  number: number;
  name: string;
  phone: string;
  status: LeadStatus;
  categoryName: string | null;
  portfolioItemTitle: string | null;
  comment: string | null;
  utmSource: string | null;
  createdAt: string;
  managerId: string | null;
};

type Detail = {
  lead: Lead & {
    history: Array<{ id: string; fromStatus: string | null; toStatus: string; createdAt: string }>;
    notes: Array<{ id: string; text: string; createdAt: string }>;
    followups: Array<{ id: string; dueAt: string }>;
  };
  members: Array<{ id: string; displayName: string }>;
};

export function LeadsManager() {
  const t = useTranslations("admin");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [note, setNote] = useState("");
  const [followupAt, setFollowupAt] = useState("");

  async function load() {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    const json = (await adminFetch(`/api/v1/admin/leads?${params}`).then((r) => r.json())) as { items?: Lead[] };
    setLeads(json.items ?? []);
  }

  useEffect(() => {
    const params = new URLSearchParams();
    void adminFetch(`/api/v1/admin/leads?${params}`)
      .then((response) => response.json())
      .then((json: { items?: Lead[] }) => setLeads(json.items ?? []));
  }, []);

  async function open(id: string) {
    setSelected(id);
    const json = (await adminFetch(`/api/v1/admin/leads/${id}`).then((r) => r.json())) as Detail;
    setDetail(json);
  }

  return (
    <AdminShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{t("leads")}</h1>
        <button
          className="h-11 rounded-lg border px-4"
          onClick={async () => {
            const response = await adminFetch("/api/v1/admin/leads/export");
            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = "leads.csv";
            link.click();
            URL.revokeObjectURL(url);
          }}
        >
          {t("exportCsv")}
        </button>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <input className="h-11 rounded-lg border px-3" placeholder={t("search")} value={q} onChange={(event) => setQ(event.target.value)} />
        <select className="h-11 rounded-lg border px-3" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">{t("allStatuses")}</option>
          {LEAD_STATUSES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <button className="h-11 rounded-lg border px-4" onClick={() => void load()}>
          {t("filter")}
        </button>
      </div>
      <ul className="mt-4 space-y-2">
        {leads.map((lead) => (
          <li key={lead.id}>
            <button className="w-full rounded-xl bg-[var(--surface)] p-3 text-left" onClick={() => void open(lead.id)}>
              #{lead.number} {lead.name} {lead.phone} — {lead.status}
            </button>
          </li>
        ))}
      </ul>
      {detail && selected && (
        <section className="mt-6 rounded-2xl bg-[var(--surface)] p-4">
          <h2 className="text-xl font-semibold">
            #{detail.lead.number} {detail.lead.name}
          </h2>
          <p className="mt-2">{detail.lead.phone}</p>
          <p className="text-sm text-[var(--muted-foreground)]">
            {detail.lead.categoryName} {detail.lead.portfolioItemTitle} {detail.lead.utmSource}
          </p>
          {detail.lead.comment && <p className="mt-2">{detail.lead.comment}</p>}
          <a className="mt-3 inline-block underline" href={buildWhatsAppUrl(detail.lead.phone, `Заявка #${detail.lead.number}`) ?? "#"}>
            WhatsApp
          </a>
          <label className="mt-4 block text-sm">
            {t("status")}
            <select
              className="mt-1 h-11 w-full rounded-lg border px-3"
              value={detail.lead.status}
              onChange={async (event) => {
                const next = event.target.value as LeadStatus;
                if (!canTransition(detail.lead.status, next)) return;
                await adminFetch(`/api/v1/admin/leads/${selected}`, { method: "PATCH", body: JSON.stringify({ status: next }) });
                await open(selected);
                await load();
              }}
            >
              {LEAD_STATUSES.map((item) => (
                <option key={item} value={item} disabled={item !== detail.lead.status && !canTransition(detail.lead.status, item)}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-3 block text-sm">
            {t("manager")}
            <select
              className="mt-1 h-11 w-full rounded-lg border px-3"
              value={detail.lead.managerId ?? ""}
              onChange={async (event) => {
                await adminFetch(`/api/v1/admin/leads/${selected}`, {
                  method: "PATCH",
                  body: JSON.stringify({ managerId: event.target.value || null }),
                });
                await open(selected);
              }}
            >
              <option value="">{t("unassigned")}</option>
              {detail.members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.displayName}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-3 block text-sm">
            {t("note")}
            <textarea className="mt-1 w-full rounded-lg border p-3" value={note} onChange={(event) => setNote(event.target.value)} />
          </label>
          <label className="mt-3 block text-sm">
            {t("followup")}
            <input className="mt-1 h-11 w-full rounded-lg border px-3" type="datetime-local" value={followupAt} onChange={(event) => setFollowupAt(event.target.value)} />
          </label>
          <button
            className="mt-3 h-11 rounded-xl bg-[var(--accent-strong)] px-4 text-[var(--accent-foreground)]"
            onClick={async () => {
              await adminFetch(`/api/v1/admin/leads/${selected}`, {
                method: "PATCH",
                body: JSON.stringify({ note, followupAt: followupAt ? new Date(followupAt).toISOString() : null }),
              });
              setNote("");
              await open(selected);
            }}
          >
            {t("save")}
          </button>
          <div className="mt-4">
            <h3 className="font-medium">{t("history")}</h3>
            <ul className="mt-2 space-y-1 text-sm">
              {detail.lead.history.map((item) => (
                <li key={item.id}>
                  {item.fromStatus ?? "—"} → {item.toStatus}
                </li>
              ))}
            </ul>
            <ul className="mt-2 space-y-1 text-sm">
              {detail.lead.notes.map((item) => (
                <li key={item.id}>{item.text}</li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </AdminShell>
  );
}
