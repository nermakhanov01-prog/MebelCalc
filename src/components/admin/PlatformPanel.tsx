"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { AdminShell } from "@/components/admin/AdminShell";
import { adminFetch } from "@/lib/admin-fetch";

type Tenant = { id: string; slug: string; status: string; isPublic: boolean; owners: string[] };

export function PlatformPanel() {
  const t = useTranslations("admin");
  const [items, setItems] = useState<Tenant[]>([]);
  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    const json = (await adminFetch("/api/v1/admin/platform/tenants").then((r) => r.json())) as { items?: Tenant[] };
    setItems(json.items ?? []);
  }

  useEffect(() => {
    void adminFetch("/api/v1/admin/platform/tenants")
      .then((response) => response.json())
      .then((json: { items?: Tenant[] }) => setItems(json.items ?? []));
  }, []);

  return (
    <AdminShell platform>
      <h1 className="text-2xl font-semibold">{t("platform")}</h1>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <input className="h-11 rounded-lg border px-3" placeholder="slug" value={slug} onChange={(event) => setSlug(event.target.value)} />
        <input className="h-11 rounded-lg border px-3" placeholder={t("name")} value={name} onChange={(event) => setName(event.target.value)} />
        <input className="h-11 rounded-lg border px-3" placeholder="owner@example.kz" value={email} onChange={(event) => setEmail(event.target.value)} />
        <input className="h-11 rounded-lg border px-3" type="password" placeholder={t("password")} value={password} onChange={(event) => setPassword(event.target.value)} />
      </div>
      <button
        className="mt-3 h-11 rounded-xl bg-[var(--accent-strong)] px-4 text-[var(--accent-foreground)]"
        onClick={async () => {
          const response = await adminFetch("/api/v1/admin/platform/tenants", {
            method: "POST",
            body: JSON.stringify({ slug, name, email, password }),
          });
          setMessage(response.ok ? t("saved") : t("saveError"));
          await load();
        }}
      >
        {t("createTenant")}
      </button>
      {message && <p className="mt-3">{message}</p>}
      <ul className="mt-6 space-y-2">
        {items.map((item) => (
          <li key={item.id} className="flex items-center justify-between rounded-xl bg-[var(--surface)] p-3">
            <span>
              {item.slug} · {item.status} · {item.owners.join(", ")}
            </span>
            <button
              className="h-11 rounded-lg border px-3"
              onClick={async () => {
                await adminFetch("/api/v1/admin/platform/tenants", {
                  method: "PATCH",
                  body: JSON.stringify({ id: item.id, status: item.status === "ACTIVE" ? "DISABLED" : "ACTIVE" }),
                });
                await load();
              }}
            >
              {item.status === "ACTIVE" ? t("disable") : t("enable")}
            </button>
          </li>
        ))}
      </ul>
    </AdminShell>
  );
}
