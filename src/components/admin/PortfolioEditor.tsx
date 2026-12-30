"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { AdminShell } from "@/components/admin/AdminShell";
import { adminFetch } from "@/lib/admin-fetch";

type Category = { id: string; key: string; name: { ru: string } };
type Item = { id: string; title: { ru: string }; category: { key: string }; images: Array<{ media: { storageKey: string } }> };

export function PortfolioEditor() {
  const t = useTranslations("admin");
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [key, setKey] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [mediaId, setMediaId] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  async function load() {
    const json = (await adminFetch("/api/v1/admin/portfolio").then((r) => r.json())) as { categories: Category[]; items: Item[] };
    setCategories(json.categories ?? []);
    setItems(json.items ?? []);
    if (!categoryId && json.categories[0]) setCategoryId(json.categories[0].id);
  }

  useEffect(() => {
    void adminFetch("/api/v1/admin/portfolio")
      .then((response) => response.json())
      .then((json: { categories: Category[]; items: Item[] }) => {
        setCategories(json.categories ?? []);
        setItems(json.items ?? []);
        if (json.categories[0]) setCategoryId(json.categories[0].id);
      });
  }, []);

  return (
    <AdminShell>
      <h1 className="text-2xl font-semibold">{t("portfolio")}</h1>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <input className="h-11 rounded-lg border px-3" placeholder="kitchen" value={key} onChange={(event) => setKey(event.target.value)} />
        <input className="h-11 rounded-lg border px-3" placeholder={t("category")} value={categoryName} onChange={(event) => setCategoryName(event.target.value)} />
      </div>
      <button
        className="mt-3 h-11 rounded-lg border px-4"
        onClick={async () => {
          const response = await adminFetch("/api/v1/admin/portfolio", {
            method: "POST",
            body: JSON.stringify({ kind: "category", key, name: { ru: categoryName, kk: categoryName } }),
          });
          setMessage(response.ok ? t("saved") : t("saveError"));
          await load();
        }}
      >
        {t("addCategory")}
      </button>
      <div className="mt-6 space-y-3">
        <input className="h-11 w-full rounded-lg border px-3" placeholder={t("projectTitle")} value={title} onChange={(event) => setTitle(event.target.value)} />
        <select className="h-11 w-full rounded-lg border px-3" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
          {categories.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name.ru}
            </option>
          ))}
        </select>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            const form = new FormData();
            form.set("file", file);
            const json = (await adminFetch("/api/v1/admin/media", { method: "POST", body: form }).then((r) => r.json())) as { id?: string };
            setMediaId(json.id ?? null);
          }}
        />
        <button
          className="h-11 rounded-xl bg-[var(--accent-strong)] px-4 text-[var(--accent-foreground)]"
          onClick={async () => {
            const response = await adminFetch("/api/v1/admin/portfolio", {
              method: "POST",
              body: JSON.stringify({
                kind: "item",
                categoryId,
                title: { ru: title, kk: title },
                summary: { ru: title, kk: title },
                material: { ru: "", kk: "" },
                mediaId,
              }),
            });
            setMessage(response.ok ? t("saved") : t("saveError"));
            await load();
          }}
        >
          {t("addProject")}
        </button>
      </div>
      {message && <p className="mt-3">{message}</p>}
      <ul className="mt-6 space-y-2">
        {items.map((item) => (
          <li key={item.id} className="rounded-xl bg-[var(--surface)] p-3">
            {item.title.ru} · {item.category.key}
          </li>
        ))}
      </ul>
    </AdminShell>
  );
}
