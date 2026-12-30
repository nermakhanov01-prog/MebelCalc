export type LocalizedText = { ru: string; kk?: string };

export function pickLocaleText(value: LocalizedText | string | null | undefined, locale: string, fallbackLocale = "ru"): string {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (locale === "kk" && value.kk) return value.kk;
  if (locale === "ru") return value.ru;
  return value[fallbackLocale as "ru" | "kk"] ?? value.ru;
}
