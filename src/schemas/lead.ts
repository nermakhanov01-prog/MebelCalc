import { z } from "zod";
import { isValidName, normalizeName } from "@/lib/name";
import { isValidPhone, normalizePhone } from "@/lib/phone";

export const leadInputSchema = z.object({
  intent: z.enum(["QUOTE", "MEASUREMENT"]),
  name: z.string().transform(normalizeName).refine(isValidName, "NAME_INVALID"),
  phone: z
    .string()
    .refine(isValidPhone, "PHONE_INVALID")
    .transform((value) => normalizePhone(value) as string),
  consent: z.literal(true, { error: "CONSENT_REQUIRED" }),
  categoryKey: z.string().max(64).optional().nullable(),
  portfolioItemId: z.string().uuid().optional().nullable(),
  comment: z.string().max(2000).optional().nullable(),
  budget: z.string().max(100).optional().nullable(),
  dimensions: z.string().max(200).optional().nullable(),
  preferredDate: z.string().max(32).optional().nullable(),
  utmSource: z.string().max(120).optional().nullable(),
  utmMedium: z.string().max(120).optional().nullable(),
  utmCampaign: z.string().max(120).optional().nullable(),
  utmContent: z.string().max(120).optional().nullable(),
  utmTerm: z.string().max(120).optional().nullable(),
  referrer: z.string().max(300).optional().nullable(),
  sessionId: z.string().uuid().optional().nullable(),
  locale: z.enum(["ru", "kk"]),
  website: z.string().max(0).optional().nullable(),
  formStartedAt: z.number().int().optional(),
});

export type LeadInput = z.infer<typeof leadInputSchema>;
