import { describe, expect, it } from "vitest";
import { formatPhoneMask, normalizePhone } from "@/lib/phone";
import { buildWhatsAppUrl, buildTelegramUrl, isSafeExternalUrl } from "@/lib/contacts";
import { isValidName } from "@/lib/name";
import { isValidSlug } from "@/lib/slug";
import { canTransition } from "@/lib/lead-status";
import { conversionRate } from "@/lib/analytics";
import { csvEscape } from "@/lib/csv";
import { deriveBrandTokens, contrastRatio } from "@/lib/branding";

describe("phone", () => {
  it("normalizes local formats", () => {
    expect(normalizePhone("8 (700) 123-45-67")).toBe("+77001234567");
    expect(normalizePhone("+7 700 123 45 67")).toBe("+77001234567");
    expect(normalizePhone("7001234567")).toBe("+77001234567");
    expect(normalizePhone("123")).toBeNull();
  });
  it("masks", () => {
    expect(formatPhoneMask("77001234567")).toContain("+7");
  });
});

describe("contacts", () => {
  it("builds whatsapp url", () => {
    expect(buildWhatsAppUrl("+77001234567", "Привет")).toBe(`https://wa.me/77001234567?text=${encodeURIComponent("Привет")}`);
  });
  it("validates telegram", () => {
    expect(buildTelegramUrl("@forma_mebel")).toBe("https://t.me/forma_mebel");
    expect(buildTelegramUrl("ab")).toBeNull();
  });
  it("rejects unsafe urls", () => {
    expect(isSafeExternalUrl("https://example.com")).toBe(true);
    expect(isSafeExternalUrl("http://example.com")).toBe(false);
    expect(isSafeExternalUrl("https://localhost/x")).toBe(false);
  });
});

describe("validation", () => {
  it("accepts kazakh names", () => {
    expect(isValidName("Әлия Нұрлан")).toBe(true);
    expect(isValidName("A")).toBe(false);
  });
  it("validates slug", () => {
    expect(isValidSlug("forma-mebel")).toBe(true);
    expect(isValidSlug("admin")).toBe(false);
  });
  it("status transitions", () => {
    expect(canTransition("NEW", "CONTACTED")).toBe(true);
    expect(canTransition("CONTRACT_SIGNED", "LOST")).toBe(false);
  });
  it("conversion", () => {
    expect(conversionRate({ sessionsWithLead: 2, uniqueSessions: 8 })).toBe(0.25);
  });
  it("csv injection", () => {
    expect(csvEscape("=1+1")).toBe("'=1+1");
  });
  it("brand contrast", () => {
    const tokens = deriveBrandTokens("#9a805b", "light");
    expect(contrastRatio(tokens.accentForeground, tokens.accentStrong)).toBeGreaterThanOrEqual(4.5);
  });
});
