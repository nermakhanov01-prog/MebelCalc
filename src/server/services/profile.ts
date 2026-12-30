import "server-only";
import { unstable_cache } from "next/cache";
import { getPrisma } from "@/server/database/client";
import { pickLocaleText, type LocalizedText } from "@/lib/locale-text";
import { deriveBrandTokens } from "@/lib/branding";
import {
  buildInstagramUrl,
  buildPhoneUrl,
  buildTelegramUrl,
  buildWhatsAppUrl,
  isSafeExternalUrl,
} from "@/lib/contacts";
import type { DraftContent, PublicProfileConfig } from "@/types/profile";

type PublishedRow = {
  tenant_id: string;
  slug: string;
  is_demo: boolean;
  default_locale: string;
  snapshot: DraftContent & {
    categories: Array<{ key: string; name: LocalizedText }>;
    portfolio: Array<{
      id: string;
      categoryKey: string;
      title: LocalizedText;
      summary: LocalizedText;
      material: LocalizedText;
      dimensions?: string;
      priceFrom?: number;
      priceTo?: number;
      currency: string;
      leadTime?: LocalizedText;
      isDemo: boolean;
      images: Array<{ key: string; alt: LocalizedText; width: number; height: number }>;
    }>;
    media: Record<string, string>;
  };
};

async function loadPublishedProfileUncached(slug: string, locale: string): Promise<PublicProfileConfig | null> {
  const prisma = getPrisma();
  const rows = await prisma.$queryRaw<PublishedRow[]>`SELECT * FROM lookup_published_tenant(${slug})`;
  const row = rows[0];
  if (!row) return null;
  const snap = row.snapshot;
  const loc = locale === "kk" ? "kk" : "ru";
  const fallback = row.default_locale;
  const text = (value: LocalizedText | undefined) => pickLocaleText(value, loc, fallback);
  const whatsapp = snap.contacts.find((item) => item.type === "WHATSAPP" && item.enabled)?.value;
  const telegram = snap.contacts.find((item) => item.type === "TELEGRAM" && item.enabled)?.value;
  const phone = snap.contacts.find((item) => item.type === "PHONE" && item.enabled)?.value;
  const media = snap.media ?? {};

  const contacts = snap.contacts
    .filter((item) => item.enabled)
    .map((item) => {
      let href: string | undefined;
      if (item.type === "WHATSAPP") href = buildWhatsAppUrl(item.value, text(snap.whatsappTemplate)) ?? undefined;
      if (item.type === "TELEGRAM") href = buildTelegramUrl(item.value) ?? undefined;
      if (item.type === "PHONE") href = buildPhoneUrl(item.value) ?? undefined;
      if (item.type === "INSTAGRAM") href = buildInstagramUrl(item.value) ?? undefined;
      if (item.type === "EXTERNAL_URL" || item.type === "CATALOG") {
        href = isSafeExternalUrl(item.value) ? item.value : undefined;
      }
      if (item.type === "PORTFOLIO") href = "#portfolio";
      if ((item.type === "WHATSAPP" || item.type === "TELEGRAM" || item.type === "PHONE" || item.type === "INSTAGRAM" || item.type === "EXTERNAL_URL" || item.type === "CATALOG") && !href) {
        return null;
      }
      return {
        type: item.type,
        href,
        title: text(item.title),
        description: text(item.description),
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  return {
    slug: row.slug,
    locale: loc,
    name: text(snap.name),
    city: text(snap.city),
    headline: text(snap.headline),
    description: text(snap.description),
    status: snap.status,
    statusLabel: text(snap.statusLabel) || "",
    privacyPolicy: text(snap.privacyPolicy),
    whatsappPhone: whatsapp,
    telegramUsername: telegram,
    phone,
    whatsappTemplate: text(snap.whatsappTemplate),
    offer: {
      ...snap.offer,
      titleText: text(snap.offer.title),
      bodyText: text(snap.offer.body),
      primaryLabelText: text(snap.offer.primaryLabel),
      secondaryLabelText: text(snap.offer.secondaryLabel),
      imageKey: snap.offer.imageMediaId ? media[snap.offer.imageMediaId] : undefined,
    },
    contacts,
    sections: snap.sections,
    benefits: snap.benefits.map((item) => ({ title: text(item.title), body: text(item.body) })),
    process: snap.process.map((item) => ({ title: text(item.title), body: text(item.body) })),
    reviews: snap.reviews.map((item) => ({ author: text(item.author), body: text(item.body) })),
    branding: {
      accentColor: snap.branding.accentColor,
      defaultTheme: snap.branding.defaultTheme,
      logoShape: snap.branding.logoShape,
      logoKey: snap.branding.logoMediaId ? media[snap.branding.logoMediaId] : undefined,
      tokens: {
        light: deriveBrandTokens(snap.branding.accentColor, "light"),
        dark: deriveBrandTokens(snap.branding.accentColor, "dark"),
      },
    },
    seo: {
      title: text(snap.seo.title) || text(snap.name),
      description: text(snap.seo.description) || text(snap.description),
    },
    categories: snap.categories.map((item) => ({ key: item.key, name: text(item.name) })),
    portfolio: snap.portfolio.map((item) => ({
      id: item.id,
      categoryKey: item.categoryKey,
      categoryName: text(snap.categories.find((category) => category.key === item.categoryKey)?.name),
      title: text(item.title),
      summary: text(item.summary),
      material: text(item.material),
      dimensions: item.dimensions,
      priceFrom: item.priceFrom,
      priceTo: item.priceTo,
      currency: item.currency,
      leadTime: item.leadTime ? text(item.leadTime) : undefined,
      isDemo: item.isDemo,
      images: item.images.map((image) => ({
        key: image.key,
        alt: text(image.alt),
        width: image.width,
        height: image.height,
      })),
    })),
    isDemo: row.is_demo,
  };
}

export async function loadPublishedProfile(slug: string, locale: string): Promise<PublicProfileConfig | null> {
  return unstable_cache(() => loadPublishedProfileUncached(slug, locale), ["public-profile", slug, locale], {
    tags: [`profile:${slug}`],
    revalidate: 60,
  })();
}

export async function loadDraftProfile(tenantId: string, locale: string): Promise<PublicProfileConfig | null> {
  const { withTenant } = await import("@/server/database/tenant");
  return withTenant(tenantId, async (tx) => {
    const tenant = await tx.tenant.findUnique({ where: { id: tenantId } });
    const profile = await tx.businessProfile.findUnique({
      where: { tenantId },
      include: { draft: true },
    });
    if (!tenant || !profile?.draft) return null;
    const categories = await tx.portfolioCategory.findMany({ where: { tenantId, archivedAt: null } });
    const items = await tx.portfolioItem.findMany({
      where: { tenantId, archivedAt: null },
      include: { images: { include: { media: true } }, category: true },
    });
    const media = await tx.mediaAsset.findMany({ where: { tenantId } });
    const snapshot = {
      ...(profile.draft.content as DraftContent),
      categories: categories.map((item) => ({ key: item.key, name: item.name as LocalizedText })),
      portfolio: items.map((item) => ({
        id: item.id,
        categoryKey: item.category.key,
        title: item.title as LocalizedText,
        summary: item.summary as LocalizedText,
        material: item.material as LocalizedText,
        dimensions: item.dimensions ?? undefined,
        priceFrom: item.priceFrom ?? undefined,
        priceTo: item.priceTo ?? undefined,
        currency: item.currency,
        leadTime: (item.leadTime as LocalizedText | null) ?? undefined,
        isDemo: item.isDemo,
        images: item.images.map((image) => ({
          key: image.media.storageKey,
          alt: image.alt as LocalizedText,
          width: image.media.width,
          height: image.media.height,
        })),
      })),
      media: Object.fromEntries(media.map((asset) => [asset.id, asset.storageKey])),
    };
    const loc = locale === "kk" ? "kk" : "ru";
    const fallback = profile.defaultLocale;
    const text = (value: LocalizedText | undefined) => pickLocaleText(value, loc, fallback);
    const snap = snapshot;
    const whatsapp = snap.contacts.find((item) => item.type === "WHATSAPP" && item.enabled)?.value;
    const telegram = snap.contacts.find((item) => item.type === "TELEGRAM" && item.enabled)?.value;
    const phone = snap.contacts.find((item) => item.type === "PHONE" && item.enabled)?.value;
    const mediaMap = snap.media ?? {};
    const contacts = snap.contacts
      .filter((item) => item.enabled)
      .map((item) => {
        let href: string | undefined;
        if (item.type === "WHATSAPP") href = buildWhatsAppUrl(item.value, text(snap.whatsappTemplate)) ?? undefined;
        if (item.type === "TELEGRAM") href = buildTelegramUrl(item.value) ?? undefined;
        if (item.type === "PHONE") href = buildPhoneUrl(item.value) ?? undefined;
        if (item.type === "INSTAGRAM") href = buildInstagramUrl(item.value) ?? undefined;
        if (item.type === "EXTERNAL_URL" || item.type === "CATALOG") href = isSafeExternalUrl(item.value) ? item.value : undefined;
        if (item.type === "PORTFOLIO") href = "#portfolio";
        if ((item.type === "WHATSAPP" || item.type === "TELEGRAM" || item.type === "PHONE" || item.type === "INSTAGRAM" || item.type === "EXTERNAL_URL" || item.type === "CATALOG") && !href) {
          return null;
        }
        return { type: item.type, href, title: text(item.title), description: text(item.description) };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
    return {
      slug: tenant.slug,
      locale: loc,
      name: text(snap.name),
      city: text(snap.city),
      headline: text(snap.headline),
      description: text(snap.description),
      status: snap.status,
      statusLabel: text(snap.statusLabel) || "",
      privacyPolicy: text(snap.privacyPolicy),
      whatsappPhone: whatsapp,
      telegramUsername: telegram,
      phone,
      whatsappTemplate: text(snap.whatsappTemplate),
      offer: {
        ...snap.offer,
        titleText: text(snap.offer.title),
        bodyText: text(snap.offer.body),
        primaryLabelText: text(snap.offer.primaryLabel),
        secondaryLabelText: text(snap.offer.secondaryLabel),
        imageKey: snap.offer.imageMediaId ? mediaMap[snap.offer.imageMediaId] : undefined,
      },
      contacts,
      sections: snap.sections,
      benefits: snap.benefits.map((item) => ({ title: text(item.title), body: text(item.body) })),
      process: snap.process.map((item) => ({ title: text(item.title), body: text(item.body) })),
      reviews: snap.reviews.map((item) => ({ author: text(item.author), body: text(item.body) })),
      branding: {
        accentColor: snap.branding.accentColor,
        defaultTheme: snap.branding.defaultTheme,
        logoShape: snap.branding.logoShape,
        logoKey: snap.branding.logoMediaId ? mediaMap[snap.branding.logoMediaId] : undefined,
        tokens: {
          light: deriveBrandTokens(snap.branding.accentColor, "light"),
          dark: deriveBrandTokens(snap.branding.accentColor, "dark"),
        },
      },
      seo: { title: text(snap.seo.title) || text(snap.name), description: text(snap.seo.description) || text(snap.description) },
      categories: snap.categories.map((item) => ({ key: item.key, name: text(item.name) })),
      portfolio: snap.portfolio.map((item) => ({
        id: item.id,
        categoryKey: item.categoryKey,
        categoryName: text(snap.categories.find((category) => category.key === item.categoryKey)?.name),
        title: text(item.title),
        summary: text(item.summary),
        material: text(item.material),
        dimensions: item.dimensions,
        priceFrom: item.priceFrom,
        priceTo: item.priceTo,
        currency: item.currency,
        leadTime: item.leadTime ? text(item.leadTime) : undefined,
        isDemo: item.isDemo,
        images: item.images.map((image) => ({
          key: image.key,
          alt: text(image.alt),
          width: image.width,
          height: image.height,
        })),
      })),
      isDemo: tenant.isDemo,
    };
  });
}
