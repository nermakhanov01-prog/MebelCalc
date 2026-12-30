import { z } from "zod";
import { isAccentColor } from "@/lib/branding";
import { isValidPhone } from "@/lib/phone";
import { buildInstagramUrl, buildTelegramUrl, isSafeExternalUrl } from "@/lib/contacts";

const localized = z.object({
  ru: z.string().max(4000),
  kk: z.string().max(4000).optional(),
});

const noHtml = (value: string) => !/<[^>]+>/.test(value);

function localizedSafe(value: { ru: string; kk?: string }): boolean {
  return noHtml(value.ru) && (value.kk === undefined || noHtml(value.kk));
}

export const draftContentSchema = z
  .object({
    name: localized,
    city: localized,
    headline: localized,
    description: localized,
    status: z.enum(["ACCEPTING_ORDERS", "LIMITED_AVAILABILITY", "FULLY_BOOKED", "TEMPORARILY_CLOSED"]),
    statusLabel: localized.optional(),
    privacyPolicy: localized,
    whatsappTemplate: localized,
    offer: z.object({
      title: localized,
      body: localized,
      imageMediaId: z.string().uuid().optional(),
      primaryLabel: localized,
      primaryAction: z.enum(["QUOTE", "MEASUREMENT", "WHATSAPP", "TELEGRAM", "PHONE", "PORTFOLIO", "LEAD_FORM"]),
      secondaryLabel: localized,
      secondaryAction: z.enum(["QUOTE", "MEASUREMENT", "WHATSAPP", "TELEGRAM", "PHONE", "PORTFOLIO", "LEAD_FORM"]),
      tone: z.enum(["default", "accent", "muted"]),
    }),
    contacts: z.array(
      z.object({
        type: z.enum(["WHATSAPP", "TELEGRAM", "PHONE", "INSTAGRAM", "PORTFOLIO", "CATALOG", "LEAD_FORM", "EXTERNAL_URL"]),
        value: z.string().max(300),
        title: localized,
        description: localized,
        enabled: z.boolean(),
      }),
    ),
    sections: z.array(
      z.object({
        type: z.enum(["hero", "contacts", "portfolio", "benefits", "process", "reviews", "leadForm"]),
        enabled: z.boolean(),
      }),
    ),
    benefits: z.array(z.object({ title: localized, body: localized })),
    process: z.array(z.object({ title: localized, body: localized })),
    reviews: z.array(z.object({ author: localized, body: localized })),
    branding: z.object({
      accentColor: z.string().refine(isAccentColor, "ACCENT_INVALID"),
      defaultTheme: z.enum(["LIGHT", "DARK", "SYSTEM"]),
      logoShape: z.enum(["CIRCLE", "ROUNDED"]),
      logoMediaId: z.string().uuid().optional(),
    }),
    seo: z.object({
      title: localized,
      description: localized,
    }),
  })
  .superRefine((value, ctx) => {
    const texts = [
      value.name,
      value.city,
      value.headline,
      value.description,
      value.privacyPolicy,
      value.whatsappTemplate,
      value.offer.title,
      value.offer.body,
      value.seo.title,
      value.seo.description,
    ];
    if (texts.some((item) => !localizedSafe(item))) {
      ctx.addIssue({ code: "custom", message: "HTML_FORBIDDEN" });
    }
    for (const contact of value.contacts) {
      if (!contact.enabled) continue;
      if (contact.type === "WHATSAPP" || contact.type === "PHONE") {
        if (!isValidPhone(contact.value)) ctx.addIssue({ code: "custom", message: "PHONE_INVALID", path: ["contacts"] });
      }
      if (contact.type === "TELEGRAM" && !buildTelegramUrl(contact.value)) {
        ctx.addIssue({ code: "custom", message: "TELEGRAM_INVALID", path: ["contacts"] });
      }
      if (contact.type === "INSTAGRAM" && !buildInstagramUrl(contact.value)) {
        ctx.addIssue({ code: "custom", message: "INSTAGRAM_INVALID", path: ["contacts"] });
      }
      if ((contact.type === "EXTERNAL_URL" || contact.type === "CATALOG") && contact.value && !isSafeExternalUrl(contact.value)) {
        ctx.addIssue({ code: "custom", message: "URL_INVALID", path: ["contacts"] });
      }
    }
  });
