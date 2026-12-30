"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AdminShell } from "@/components/admin/AdminShell";
import { adminFetch } from "@/lib/admin-fetch";
import type { DraftContent } from "@/types/profile";

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-sm">
      {label}
      <input className="mt-1 h-11 w-full rounded-lg border px-3" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

export function ProfileEditor() {
  const t = useTranslations("admin");
  const locale = useLocale();
  const [revision, setRevision] = useState(1);
  const [slug, setSlug] = useState("");
  const [content, setContent] = useState<DraftContent | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    void adminFetch("/api/v1/admin/profile")
      .then((r) => r.json())
      .then((json: { slug: string; draft?: { revision: number; content: DraftContent } }) => {
        setSlug(json.slug);
        setRevision(json.draft?.revision ?? 1);
        setContent(json.draft?.content ?? null);
      });
  }, []);

  if (!content) {
    return (
      <AdminShell>
        <p>{t("loading")}</p>
      </AdminShell>
    );
  }

  const setLocalized = (key: "name" | "city" | "headline" | "description", locale: "ru" | "kk", value: string) => {
    setContent({ ...content, [key]: { ...content[key], [locale]: value } });
  };

  return (
    <AdminShell>
      <h1 className="text-2xl font-semibold">{t("profile")}</h1>
      <p className="mt-2 text-sm text-[var(--muted-foreground)]">/{slug}</p>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_440px]">
        <div className="space-y-4">
          <Field label={`${t("name")} RU`} value={content.name.ru} onChange={(value) => setLocalized("name", "ru", value)} />
          <Field label={`${t("name")} KK`} value={content.name.kk ?? ""} onChange={(value) => setLocalized("name", "kk", value)} />
          <Field label={`${t("city")} RU`} value={content.city.ru} onChange={(value) => setLocalized("city", "ru", value)} />
          <Field label={`${t("headline")} RU`} value={content.headline.ru} onChange={(value) => setLocalized("headline", "ru", value)} />
          <Field label={`${t("headline")} KK`} value={content.headline.kk ?? ""} onChange={(value) => setLocalized("headline", "kk", value)} />
          <label className="block text-sm">
            {t("description")} RU
            <textarea className="mt-1 w-full rounded-lg border p-3" value={content.description.ru} onChange={(event) => setLocalized("description", "ru", event.target.value)} />
          </label>
          <Field
            label={t("offerTitle")}
            value={content.offer.title.ru}
            onChange={(value) => setContent({ ...content, offer: { ...content.offer, title: { ...content.offer.title, ru: value } } })}
          />
          <Field
            label={t("primaryCta")}
            value={content.offer.primaryLabel.ru}
            onChange={(value) => setContent({ ...content, offer: { ...content.offer, primaryLabel: { ...content.offer.primaryLabel, ru: value } } })}
          />
          <Field
            label="WhatsApp"
            value={content.contacts.find((item) => item.type === "WHATSAPP")?.value ?? ""}
            onChange={(value) =>
              setContent({
                ...content,
                contacts: content.contacts.map((item) => (item.type === "WHATSAPP" ? { ...item, value } : item)),
              })
            }
          />
          <Field
            label="Telegram"
            value={content.contacts.find((item) => item.type === "TELEGRAM")?.value ?? ""}
            onChange={(value) =>
              setContent({
                ...content,
                contacts: content.contacts.map((item) => (item.type === "TELEGRAM" ? { ...item, value } : item)),
              })
            }
          />
          <Field
            label={t("accent")}
            value={content.branding.accentColor}
            onChange={(value) => setContent({ ...content, branding: { ...content.branding, accentColor: value } })}
          />
          <label className="block text-sm">
            {t("defaultTheme")}
            <select
              className="mt-1 h-11 w-full rounded-lg border px-3"
              value={content.branding.defaultTheme}
              onChange={(event) =>
                setContent({
                  ...content,
                  branding: { ...content.branding, defaultTheme: event.target.value as DraftContent["branding"]["defaultTheme"] },
                })
              }
            >
              <option value="LIGHT">LIGHT</option>
              <option value="DARK">DARK</option>
              <option value="SYSTEM">SYSTEM</option>
            </select>
          </label>
          <label className="block text-sm">
            {t("logo")}
            <input
              className="mt-1 block"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                const form = new FormData();
                form.set("file", file);
                const response = await adminFetch("/api/v1/admin/media", { method: "POST", body: form });
                const json = (await response.json()) as { id?: string };
                if (json.id) setContent({ ...content, branding: { ...content.branding, logoMediaId: json.id } });
              }}
            />
          </label>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">{t("sections")}</legend>
            {content.sections.map((section, index) => (
              <label key={section.type} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={section.enabled}
                  onChange={(event) => {
                    const sections = content.sections.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, enabled: event.target.checked } : item,
                    );
                    setContent({ ...content, sections });
                  }}
                />
                {section.type}
                <button
                  type="button"
                  className="ml-auto text-xs underline"
                  onClick={() => {
                    if (index === 0) return;
                    const sections = [...content.sections];
                    const current = sections[index];
                    const previous = sections[index - 1];
                    if (!current || !previous) return;
                    sections[index - 1] = current;
                    sections[index] = previous;
                    setContent({ ...content, sections });
                  }}
                >
                  ↑
                </button>
              </label>
            ))}
          </fieldset>
          <div className="flex gap-3">
            <button
              className="h-11 rounded-xl border px-4"
              onClick={async () => {
                const response = await adminFetch("/api/v1/admin/profile", {
                  method: "PATCH",
                  body: JSON.stringify({ revision, content }),
                });
                const json = (await response.json()) as { revision?: number };
                if (response.ok && json.revision) {
                  setRevision(json.revision);
                  setMessage(t("saved"));
                } else {
                  setMessage(t("saveError"));
                }
              }}
            >
              {t("save")}
            </button>
            <button
              className="h-11 rounded-xl bg-[var(--accent-strong)] px-4 text-[var(--accent-foreground)]"
              onClick={async () => {
                const response = await adminFetch("/api/v1/admin/profile/publish", {
                  method: "POST",
                  body: JSON.stringify({ revision }),
                });
                setMessage(response.ok ? t("published") : t("publishError"));
              }}
            >
              {t("publish")}
            </button>
          </div>
          {message && <p>{message}</p>}
        </div>
        <iframe title={t("preview")} src={`/${locale}/admin/preview`} className="h-[780px] w-full rounded-2xl border bg-[var(--surface)]" />
      </div>
    </AdminShell>
  );
}
