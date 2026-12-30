"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { ThemeProvider, useTheme } from "@/components/theme/theme";
import {
  BookOpen,
  Camera,
  ClipboardList,
  Images,
  Link as LinkIcon,
  MessageCircle,
  Phone,
  Send,
} from "lucide-react";
import type { PublicProfileConfig } from "@/types/profile";
import { formatPhoneMask } from "@/lib/phone";
import { isValidName } from "@/lib/name";
import { isValidPhone } from "@/lib/phone";
import { buildWhatsAppUrl } from "@/lib/contacts";
import {
  getLeadMemoryServerSnapshot,
  getLeadMemorySnapshot,
  hydrateLeadMemory,
  saveLeadMemory,
  subscribeLeadMemory,
  type LeadDraft,
} from "@/features/lead-capture/store";
import { Link, usePathname } from "@/i18n/navigation";

const EMPTY_DRAFT: LeadDraft = {
  name: "",
  phone: "",
  consent: false,
  categoryKey: "",
  comment: "",
  budget: "",
  dimensions: "",
  preferredDate: "",
  intent: "QUOTE",
  portfolioItemId: null,
  idempotencyKey: "pending",
};

function sessionId(): string {
  const key = "mebelcalc-session";
  const existing = sessionStorage.getItem(key);
  if (existing) return existing;
  const id = crypto.randomUUID();
  sessionStorage.setItem(key, id);
  return id;
}

function sectionEnabled(profile: PublicProfileConfig, type: PublicProfileConfig["sections"][number]["type"]): boolean {
  const section = profile.sections.find((item) => item.type === type);
  return section ? section.enabled : true;
}

async function track(slug: string, type: string, extra?: Record<string, string>) {
  const params = new URLSearchParams(window.location.search);
  const payload = {
    type,
    sessionId: sessionId(),
    referrer: document.referrer,
    device: window.innerWidth < 768 ? "mobile" : "desktop",
    utmSource: params.get("utm_source"),
    utmMedium: params.get("utm_medium"),
    utmCampaign: params.get("utm_campaign"),
    utmContent: params.get("utm_content"),
    utmTerm: params.get("utm_term"),
    ...extra,
  };
  const body = JSON.stringify(payload);
  if (navigator.sendBeacon) {
    navigator.sendBeacon(`/api/v1/public/${slug}/events`, new Blob([body], { type: "application/json" }));
  } else {
    await fetch(`/api/v1/public/${slug}/events`, { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true });
  }
}

function ThemeControls() {
  const t = useTranslations("nav");
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  return (
    <label className="text-sm">
      <span className="sr-only">{t("theme")}</span>
      <select
        className="h-11 rounded-lg border border-[var(--input-border)] bg-[var(--surface)] px-2"
        value={mounted ? (theme ?? "system") : "system"}
        onChange={(event) => setTheme(event.target.value)}
      >
        <option value="light">{t("light")}</option>
        <option value="dark">{t("dark")}</option>
        <option value="system">{t("system")}</option>
      </select>
    </label>
  );
}

function iconFor(type: string) {
  if (type === "WHATSAPP") return MessageCircle;
  if (type === "TELEGRAM") return Send;
  if (type === "PHONE") return Phone;
  if (type === "INSTAGRAM") return Camera;
  if (type === "PORTFOLIO") return Images;
  if (type === "CATALOG") return BookOpen;
  if (type === "LEAD_FORM") return ClipboardList;
  return LinkIcon;
}

export function PublicProfileApp({ profile, preview = false }: { profile: PublicProfileConfig; preview?: boolean }) {
  return (
    <ThemeProvider attribute="class" defaultTheme={profile.branding.defaultTheme.toLowerCase()} enableSystem storageKey="mebelcalc-theme">
      <ProfileInner profile={profile} preview={preview} />
    </ThemeProvider>
  );
}

function ProfileInner({ profile, preview }: { profile: PublicProfileConfig; preview: boolean }) {
  const t = useTranslations();
  const locale = useLocale();
  const pathname = usePathname();
  const memory = useSyncExternalStore(subscribeLeadMemory, getLeadMemorySnapshot, getLeadMemoryServerSnapshot);
  const draft = memory.draft ?? EMPTY_DRAFT;
  const sheet = memory.open;
  const [category, setCategory] = useState("all");
  const [openItem, setOpenItem] = useState<string | null>(null);
  const [photo, setPhoto] = useState(0);
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [leadNumber, setLeadNumber] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [details, setDetails] = useState(false);
  const [website, setWebsite] = useState("");
  const [startedAt, setStartedAt] = useState(0);
  const [stickyVisible, setStickyVisible] = useState(!sectionEnabled(profile, "hero"));

  useEffect(() => {
    if (!preview) {
      hydrateLeadMemory();
      void track(profile.slug, "profile_viewed");
    }
  }, [preview, profile.slug]);

  useEffect(() => {
    const hero = document.getElementById("hero-actions");
    if (!hero) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setStickyVisible(!entry?.isIntersecting);
      },
      { threshold: 0.2 },
    );
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  const items = profile.portfolio.filter((item) => category === "all" || item.categoryKey === category);
  const current = profile.portfolio.find((item) => item.id === openItem);
  const showDetails = details || Boolean(draft.categoryKey || draft.comment || draft.budget || draft.dimensions || draft.preferredDate);

  function updateDraft(next: LeadDraft) {
    saveLeadMemory(next, sheet);
  }

  function openForm(intent: "QUOTE" | "MEASUREMENT", itemId?: string, categoryKey?: string) {
    const currentDraft = getLeadMemorySnapshot().draft ?? EMPTY_DRAFT;
    saveLeadMemory(
      {
        ...currentDraft,
        intent,
        portfolioItemId: itemId ?? currentDraft.portfolioItemId,
        categoryKey: categoryKey ?? currentDraft.categoryKey,
        idempotencyKey: currentDraft.idempotencyKey && currentDraft.idempotencyKey !== "pending" ? currentDraft.idempotencyKey : crypto.randomUUID(),
      },
      true,
    );
    setStartedAt(Date.now());
    setStatus("idle");
    if (!preview) void track(profile.slug, "lead_form_opened");
  }

  async function submit() {
    setError("");
    if (!isValidName(draft.name) || !isValidPhone(draft.phone) || !draft.consent) {
      setError(t("form.required"));
      return;
    }
    if (preview) {
      setError(t("form.error"));
      return;
    }
    setStatus("submitting");
    void track(profile.slug, "lead_form_started");
    try {
      const params = new URLSearchParams(window.location.search);
      const response = await fetch(`/api/v1/public/${profile.slug}/leads`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "Idempotency-Key": draft.idempotencyKey,
        },
        body: JSON.stringify({
          intent: draft.intent,
          name: draft.name,
          phone: draft.phone,
          consent: true,
          categoryKey: draft.categoryKey || null,
          portfolioItemId: draft.portfolioItemId,
          comment: draft.comment || null,
          budget: draft.budget || null,
          dimensions: draft.dimensions || null,
          preferredDate: draft.preferredDate || null,
          utmSource: params.get("utm_source"),
          utmMedium: params.get("utm_medium"),
          utmCampaign: params.get("utm_campaign"),
          utmContent: params.get("utm_content"),
          utmTerm: params.get("utm_term"),
          referrer: document.referrer || null,
          sessionId: sessionId(),
          locale,
          website,
          formStartedAt: startedAt,
        }),
      });
      const json = (await response.json()) as { id?: string; number?: number; error?: { code: string } };
      if (!response.ok || !json.number) {
        setStatus("error");
        setError(t("form.error"));
        void track(profile.slug, "lead_submit_failed");
        return;
      }
      setLeadNumber(json.number);
      setStatus("success");
    } catch {
      setStatus("error");
      setError(t("form.error"));
    }
  }

  const brandStyle = {
    ["--accent-light" as string]: profile.branding.tokens.light.accent,
    ["--accent-strong-light" as string]: profile.branding.tokens.light.accentStrong,
    ["--accent-foreground-light" as string]: profile.branding.tokens.light.accentForeground,
    ["--accent-dark" as string]: profile.branding.tokens.dark.accent,
    ["--accent-strong-dark" as string]: profile.branding.tokens.dark.accentStrong,
    ["--accent-foreground-dark" as string]: profile.branding.tokens.dark.accentForeground,
  };

  return (
    <div style={brandStyle} className="brand-scope pb-24">
      <header className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          {profile.branding.logoKey ? (
            <Image
              src={`/media/${profile.branding.logoKey}`}
              alt={profile.name}
              width={80}
              height={80}
              priority
              className={`h-20 w-20 object-cover ${profile.branding.logoShape === "CIRCLE" ? "rounded-full" : "rounded-2xl"}`}
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[var(--surface-muted)] text-xl font-semibold">
              {profile.name.slice(0, 1)}
            </div>
          )}
          <div>
            <h1 className="text-[20px] font-semibold leading-[26px]">{profile.name}</h1>
            <p className="text-sm text-[var(--muted-foreground)]">{profile.city}</p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <ThemeControls />
          <div className="flex gap-1" role="group" aria-label={t("nav.language")}>
            {(["ru", "kk"] as const).map((item) => (
              <Link
                key={item}
                href={pathname}
                locale={item}
                className={`flex h-11 min-w-11 items-center justify-center rounded-lg border px-2 text-sm ${locale === item ? "border-[var(--accent-strong)] font-medium" : "border-[var(--input-border)]"}`}
                onClick={() => saveLeadMemory(draft, sheet)}
              >
                {item.toUpperCase()}
              </Link>
            ))}
          </div>
        </div>
      </header>

      <p className="mt-4 text-sm font-medium">{profile.statusLabel || t(`status.${profile.status}`)}</p>
      <p className="mt-3 text-[26px] font-bold leading-8">{profile.headline}</p>
      <p className="mt-2 text-base leading-6 text-[var(--muted-foreground)]">{profile.description}</p>

      {sectionEnabled(profile, "hero") && (
        <section className="mt-6 rounded-2xl bg-[var(--surface)] p-4">
          {profile.offer.imageKey && (
            <Image src={`/media/${profile.offer.imageKey}`} alt={profile.offer.titleText} width={960} height={720} className="mb-4 aspect-[4/3] w-full rounded-xl object-cover" priority />
          )}
          <h2 className="text-xl font-semibold">{profile.offer.titleText}</h2>
          <p className="mt-2 text-[var(--muted-foreground)]">{profile.offer.bodyText}</p>
          <div id="hero-actions">
            <button className="mt-4 h-[52px] w-full rounded-xl bg-[var(--accent-strong)] font-medium text-[var(--accent-foreground)]" onClick={() => openForm(profile.offer.primaryAction === "MEASUREMENT" ? "MEASUREMENT" : "QUOTE")}>
              {profile.offer.primaryLabelText}
            </button>
            <button className="mt-2 h-11 w-full rounded-xl border border-[var(--border)]" onClick={() => openForm("MEASUREMENT")}>
              {profile.offer.secondaryLabelText}
            </button>
          </div>
        </section>
      )}

      {sectionEnabled(profile, "contacts") && (
      <section className="mt-6 space-y-2">
        {profile.contacts.map((contact) => {
          const Icon = iconFor(contact.type);
          const content = (
            <>
              <Icon size={20} />
              <span className="flex-1">
                <span className="block font-medium">{contact.title}</span>
                <span className="block text-sm text-[var(--muted-foreground)]">{contact.description}</span>
              </span>
            </>
          );
          if (contact.type === "LEAD_FORM") {
            return (
              <button key={contact.type} className="flex min-h-16 w-full items-center gap-3 rounded-2xl bg-[var(--surface)] px-4 text-left" onClick={() => openForm("QUOTE")}>
                {content}
              </button>
            );
          }
          return (
            <a
              key={`${contact.type}-${contact.title}`}
              href={contact.href}
              className="flex min-h-16 items-center gap-3 rounded-2xl bg-[var(--surface)] px-4"
              rel={contact.href?.startsWith("http") ? "noopener noreferrer" : undefined}
              target={contact.href?.startsWith("http") ? "_blank" : undefined}
              onClick={() => {
                if (preview) return;
                if (contact.type === "WHATSAPP") void track(profile.slug, "whatsapp_clicked");
                if (contact.type === "TELEGRAM") void track(profile.slug, "telegram_clicked");
                if (contact.type === "PHONE") void track(profile.slug, "phone_clicked");
                if (contact.type === "PORTFOLIO") void track(profile.slug, "portfolio_opened");
              }}
            >
              {content}
            </a>
          );
        })}
      </section>
      )}

      {sectionEnabled(profile, "portfolio") && (
      <section id="portfolio" className="mt-8">
        <h2 className="text-xl font-semibold">{t("portfolio.title")}</h2>
        <div className="mt-3 flex gap-2 overflow-x-auto">
          <button className="h-11 rounded-full border px-4" onClick={() => setCategory("all")}>{t("portfolio.all")}</button>
          {profile.categories.map((item) => (
            <button key={item.key} className="h-11 shrink-0 rounded-full border px-4" onClick={() => setCategory(item.key)}>
              {item.name}
            </button>
          ))}
        </div>
        <div className="mt-4 space-y-4">
          {items.map((item) => (
            <article key={item.id} className="overflow-hidden rounded-2xl bg-[var(--surface)]">
              {item.images[0] && (
                <button className="block w-full" onClick={() => { setOpenItem(item.id); setPhoto(0); if (!preview) void track(profile.slug, "portfolio_item_viewed", { portfolioItemId: item.id, categoryKey: item.categoryKey }); }}>
                  <Image src={`/media/${item.images[0].key}`} alt={item.images[0].alt} width={960} height={720} className="aspect-[4/3] w-full object-cover" />
                </button>
              )}
              <div className="p-4">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold">{item.title}</h3>
                  {item.isDemo && <span className="rounded-full bg-[var(--surface-muted)] px-2 text-xs">{t("portfolio.demo")}</span>}
                </div>
                <p className="text-sm text-[var(--muted-foreground)]">{item.categoryName}</p>
                <p className="mt-2">{item.summary}</p>
                <button className="mt-3 h-11 w-full rounded-xl bg-[var(--accent-strong)] text-[var(--accent-foreground)]" onClick={() => openForm("QUOTE", item.id, item.categoryKey)}>
                  {t("cta.wantSame")}
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
      )}

      {sectionEnabled(profile, "benefits") && profile.benefits.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-semibold">{t("sections.benefits")}</h2>
          <ul className="mt-3 space-y-3">
            {profile.benefits.map((item) => (
              <li key={item.title} className="rounded-2xl bg-[var(--surface)] p-4">
                <p className="font-medium">{item.title}</p>
                <p className="text-sm text-[var(--muted-foreground)]">{item.body}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {sectionEnabled(profile, "process") && profile.process.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-semibold">{t("sections.process")}</h2>
          <ol className="mt-3 space-y-3">
            {profile.process.map((item, index) => (
              <li key={item.title} className="rounded-2xl bg-[var(--surface)] p-4">
                <p className="font-medium">{index + 1}. {item.title}</p>
                <p className="text-sm text-[var(--muted-foreground)]">{item.body}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {sectionEnabled(profile, "reviews") && profile.reviews.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-semibold">{t("sections.reviews")}</h2>
          <ul className="mt-3 space-y-3">
            {profile.reviews.map((item) => (
              <li key={item.author} className="rounded-2xl bg-[var(--surface)] p-4">
                <p>{item.body}</p>
                <p className="mt-2 text-sm font-medium">{item.author}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {sectionEnabled(profile, "leadForm") && (
        <section className="mt-8 rounded-2xl bg-[var(--surface)] p-4">
          <h2 className="text-xl font-semibold">{t("form.title")}</h2>
          <button className="mt-4 h-[52px] w-full rounded-xl bg-[var(--accent-strong)] text-[var(--accent-foreground)]" onClick={() => openForm("QUOTE")}>
            {t("cta.quote")}
          </button>
        </section>
      )}

      <footer className="mt-10 pb-8 text-sm text-[var(--muted-foreground)]">
        <p>{profile.name}, {profile.city}</p>
        <Link href={`/p/${profile.slug}/privacy`} className="underline">{t("footer.privacy")}</Link>
      </footer>

      {!sheet && stickyVisible && (
        <button className="fixed bottom-4 left-1/2 h-[52px] w-[min(408px,calc(100%-32px))] -translate-x-1/2 rounded-xl bg-[var(--accent-strong)] font-medium text-[var(--accent-foreground)]" onClick={() => openForm("QUOTE")}>
          {t("cta.quote")}
        </button>
      )}

      {current && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-40 bg-black/70 p-4"
          tabIndex={-1}
          autoFocus
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpenItem(null);
            if (event.key === "ArrowLeft") setPhoto((value) => Math.max(0, value - 1));
            if (event.key === "ArrowRight") setPhoto((value) => Math.min(current.images.length - 1, value + 1));
          }}
        >
          <div className="mx-auto max-w-[440px] rounded-2xl bg-[var(--background)] p-4">
            {current.images[photo] && (
              <Image src={`/media/${current.images[photo].key}`} alt={current.images[photo].alt} width={960} height={720} className="aspect-[4/3] w-full rounded-xl object-cover" />
            )}
            <div className="mt-3 flex justify-between">
              <button className="h-11 px-3" onClick={() => setPhoto((value) => Math.max(0, value - 1))}>{t("portfolio.prev")}</button>
              <span>{photo + 1}/{current.images.length}</span>
              <button className="h-11 px-3" onClick={() => setPhoto((value) => Math.min(current.images.length - 1, value + 1))}>{t("portfolio.next")}</button>
            </div>
            <button className="mt-3 h-11 w-full" onClick={() => setOpenItem(null)}>{t("portfolio.close")}</button>
          </div>
        </div>
      )}

      {sheet && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 md:items-center">
          <form
            className="w-full max-w-[440px] rounded-t-3xl bg-[var(--surface)] p-5 md:rounded-3xl"
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            <h2 className="text-xl font-semibold">{t("form.title")}</h2>
            {status === "success" ? (
              <div className="mt-4" aria-live="polite">
                <p>{t("form.successTitle")}</p>
                <p className="mt-2 font-medium">{t("form.successNumber")}: {leadNumber}</p>
                {profile.whatsappPhone && leadNumber && (
                  <a className="mt-4 flex h-11 items-center justify-center rounded-xl bg-[var(--accent-strong)] text-[var(--accent-foreground)]" href={buildWhatsAppUrl(profile.whatsappPhone, `${profile.whatsappTemplate} #${leadNumber}`) ?? "#"}>
                    {t("cta.whatsapp")}
                  </a>
                )}
              </div>
            ) : (
              <>
                <input className="hidden" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} aria-hidden="true" />
                <label className="mt-4 block text-sm">{t("form.name")}
                  <input className="mt-1 h-11 w-full rounded-lg border border-[var(--input-border)] px-3 text-base" value={draft.name} onChange={(event) => updateDraft({ ...draft, name: event.target.value })} />
                </label>
                <label className="mt-3 block text-sm">{t("form.phone")}
                  <input inputMode="tel" autoComplete="tel" className="mt-1 h-11 w-full rounded-lg border border-[var(--input-border)] px-3 text-base" value={draft.phone} onChange={(event) => updateDraft({ ...draft, phone: formatPhoneMask(event.target.value) })} />
                </label>
                <label className="mt-3 flex items-start gap-2 text-sm">
                  <input type="checkbox" checked={draft.consent} onChange={(event) => updateDraft({ ...draft, consent: event.target.checked })} />
                  <span>{t("form.consent")} <Link href={`/p/${profile.slug}/privacy`} className="underline">{t("form.privacy")}</Link></span>
                </label>
                <button type="button" className="mt-3 text-sm underline" onClick={() => setDetails((value) => !value)}>{t("form.details")}</button>
                {showDetails && (
                  <div className="mt-3 space-y-3">
                    <select className="h-11 w-full rounded-lg border px-3" value={draft.categoryKey} onChange={(event) => updateDraft({ ...draft, categoryKey: event.target.value })}>
                      <option value="">{t("form.category")}</option>
                      {profile.categories.map((item) => <option key={item.key} value={item.key}>{item.name}</option>)}
                    </select>
                    <textarea className="w-full rounded-lg border p-3" value={draft.comment} onChange={(event) => updateDraft({ ...draft, comment: event.target.value })} placeholder={t("form.comment")} />
                    <input className="h-11 w-full rounded-lg border px-3" value={draft.budget} onChange={(event) => updateDraft({ ...draft, budget: event.target.value })} placeholder={t("form.budget")} />
                    <input className="h-11 w-full rounded-lg border px-3" value={draft.dimensions} onChange={(event) => updateDraft({ ...draft, dimensions: event.target.value })} placeholder={t("form.dimensions")} />
                    {draft.intent === "MEASUREMENT" && (
                      <input className="h-11 w-full rounded-lg border px-3" type="date" value={draft.preferredDate} onChange={(event) => updateDraft({ ...draft, preferredDate: event.target.value })} />
                    )}
                  </div>
                )}
                {error && <p className="mt-3 text-sm text-[var(--danger)]" aria-live="polite">{error}</p>}
                <button disabled={status === "submitting"} className="mt-4 h-[52px] w-full rounded-xl bg-[var(--accent-strong)] text-[var(--accent-foreground)]">
                  {draft.intent === "MEASUREMENT" ? t("form.submitMeasurement") : t("form.submitQuote")}
                </button>
              </>
            )}
            <button type="button" className="mt-2 h-11 w-full" onClick={() => saveLeadMemory(draft, false)}>{t("portfolio.close")}</button>
          </form>
        </div>
      )}
    </div>
  );
}
