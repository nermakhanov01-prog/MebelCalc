import type { LocalizedText } from "@/lib/locale-text";

export type BusinessStatus =
  | "ACCEPTING_ORDERS"
  | "LIMITED_AVAILABILITY"
  | "FULLY_BOOKED"
  | "TEMPORARILY_CLOSED";

export type CtaAction = "QUOTE" | "MEASUREMENT" | "WHATSAPP" | "TELEGRAM" | "PHONE" | "PORTFOLIO" | "LEAD_FORM";

export type ContactType =
  | "WHATSAPP"
  | "TELEGRAM"
  | "PHONE"
  | "INSTAGRAM"
  | "PORTFOLIO"
  | "CATALOG"
  | "LEAD_FORM"
  | "EXTERNAL_URL";

export type DraftContent = {
  name: LocalizedText;
  city: LocalizedText;
  headline: LocalizedText;
  description: LocalizedText;
  status: BusinessStatus;
  statusLabel?: LocalizedText;
  privacyPolicy: LocalizedText;
  whatsappTemplate: LocalizedText;
  offer: {
    title: LocalizedText;
    body: LocalizedText;
    imageMediaId?: string;
    primaryLabel: LocalizedText;
    primaryAction: CtaAction;
    secondaryLabel: LocalizedText;
    secondaryAction: CtaAction;
    tone: "default" | "accent" | "muted";
  };
  contacts: Array<{
    type: ContactType;
    value: string;
    title: LocalizedText;
    description: LocalizedText;
    enabled: boolean;
  }>;
  sections: Array<{
    type: "hero" | "contacts" | "portfolio" | "benefits" | "process" | "reviews" | "leadForm";
    enabled: boolean;
  }>;
  benefits: Array<{ title: LocalizedText; body: LocalizedText }>;
  process: Array<{ title: LocalizedText; body: LocalizedText }>;
  reviews: Array<{ author: LocalizedText; body: LocalizedText }>;
  branding: {
    accentColor: string;
    defaultTheme: "LIGHT" | "DARK" | "SYSTEM";
    logoShape: "CIRCLE" | "ROUNDED";
    logoMediaId?: string;
  };
  seo: {
    title: LocalizedText;
    description: LocalizedText;
  };
};

export type PublicPortfolioItem = {
  id: string;
  categoryKey: string;
  categoryName: string;
  title: string;
  summary: string;
  material: string;
  dimensions?: string;
  priceFrom?: number;
  priceTo?: number;
  currency: string;
  leadTime?: string;
  isDemo: boolean;
  images: Array<{ key: string; alt: string; width: number; height: number }>;
};

export type PublicProfileConfig = {
  slug: string;
  locale: string;
  name: string;
  city: string;
  headline: string;
  description: string;
  status: BusinessStatus;
  statusLabel: string;
  privacyPolicy: string;
  whatsappPhone?: string;
  telegramUsername?: string;
  phone?: string;
  whatsappTemplate: string;
  offer: DraftContent["offer"] & {
    titleText: string;
    bodyText: string;
    primaryLabelText: string;
    secondaryLabelText: string;
    imageKey?: string;
  };
  contacts: Array<{
    type: ContactType;
    href?: string;
    title: string;
    description: string;
  }>;
  sections: DraftContent["sections"];
  benefits: Array<{ title: string; body: string }>;
  process: Array<{ title: string; body: string }>;
  reviews: Array<{ author: string; body: string }>;
  branding: {
    accentColor: string;
    defaultTheme: "LIGHT" | "DARK" | "SYSTEM";
    logoShape: "CIRCLE" | "ROUNDED";
    logoKey?: string;
    tokens: {
      light: { accent: string; accentStrong: string; accentForeground: string };
      dark: { accent: string; accentStrong: string; accentForeground: string };
    };
  };
  seo: { title: string; description: string };
  categories: Array<{ key: string; name: string }>;
  portfolio: PublicPortfolioItem[];
  isDemo: boolean;
};
