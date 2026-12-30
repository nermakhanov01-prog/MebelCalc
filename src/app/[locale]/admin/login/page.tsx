"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";

export default function AdminLoginPage() {
  const t = useTranslations("admin");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5">
      <h1 className="text-2xl font-semibold">{t("login")}</h1>
      <form
        className="mt-6 space-y-3"
        onSubmit={async (event) => {
          event.preventDefault();
          const response = await fetch("/api/v1/auth/login", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ email, password }),
          });
          if (!response.ok) {
            setError(t("loginError"));
            return;
          }
          const me = await fetch("/api/v1/auth/me").then((r) => r.json()) as { isPlatformAdmin?: boolean; tenantId?: string | null };
          router.push(me.isPlatformAdmin && !me.tenantId ? "/admin/platform" : "/admin");
        }}
      >
        <label className="block text-sm">{t("email")}
          <input className="mt-1 h-11 w-full rounded-lg border px-3" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block text-sm">{t("password")}
          <input type="password" className="mt-1 h-11 w-full rounded-lg border px-3" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
        <button className="h-11 w-full rounded-xl bg-[var(--accent-strong)] text-[var(--accent-foreground)]">{t("signIn")}</button>
      </form>
    </main>
  );
}
