import { phoneDigitsForWa, normalizePhone } from "./phone";

const TELEGRAM_PATTERN = /^[A-Za-z][A-Za-z0-9_]{3,30}[A-Za-z0-9]$/;
const INSTAGRAM_PATTERN = /^[A-Za-z0-9._]{1,30}$/;

export function buildWhatsAppUrl(phone: string, message: string): string | null {
  const digits = phoneDigitsForWa(phone);
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function normalizeTelegramUsername(input: string): string | null {
  const username = input.trim().replace(/^@/, "");
  if (!TELEGRAM_PATTERN.test(username) || username.includes("__")) return null;
  return username;
}

export function buildTelegramUrl(username: string): string | null {
  const normalized = normalizeTelegramUsername(username);
  return normalized ? `https://t.me/${normalized}` : null;
}

export function normalizeInstagramUsername(input: string): string | null {
  const username = input.trim().replace(/^@/, "");
  if (!INSTAGRAM_PATTERN.test(username) || username.includes("..")) return null;
  return username;
}

export function buildInstagramUrl(username: string): string | null {
  const normalized = normalizeInstagramUsername(username);
  return normalized ? `https://instagram.com/${normalized}` : null;
}

export function buildPhoneUrl(phone: string): string | null {
  const normalized = normalizePhone(phone);
  return normalized ? `tel:${normalized}` : null;
}

export function isSafeExternalUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return false;
    if (url.username || url.password) return false;
    const host = url.hostname.toLowerCase();
    if (host === "localhost" || host.endsWith(".localhost")) return false;
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return false;
    if (host.includes(":")) return false;
    return true;
  } catch {
    return false;
  }
}

export function applyWhatsAppTemplate(
  template: string,
  vars: { project?: string; category?: string; leadNumber?: string },
): string {
  return template
    .replaceAll("{project}", vars.project ?? "")
    .replaceAll("{category}", vars.category ?? "")
    .replaceAll("{leadNumber}", vars.leadNumber ?? "")
    .replace(/\s+/g, " ")
    .trim();
}
