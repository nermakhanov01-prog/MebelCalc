const HEX = /^#[0-9A-Fa-f]{6}$/;

export function isAccentColor(value: string): boolean {
  return HEX.test(value);
}

function lin(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const h = hex.slice(1);
  const r = Number.parseInt(h.slice(0, 2), 16);
  const g = Number.parseInt(h.slice(2, 4), 16);
  const b = Number.parseInt(h.slice(4, 6), 16);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrastRatio(a: string, b: string): number {
  const L1 = luminance(a);
  const L2 = luminance(b);
  const lighter = Math.max(L1, L2);
  const darker = Math.min(L1, L2);
  return (lighter + 0.05) / (darker + 0.05);
}

function clamp(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.slice(1);
  return [Number.parseInt(h.slice(0, 2), 16), Number.parseInt(h.slice(2, 4), 16), Number.parseInt(h.slice(4, 6), 16)];
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((v) => clamp(v).toString(16).padStart(2, "0")).join("")}`;
}

function adjustLightness(hex: string, delta: number): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r + delta, g + delta, b + delta);
}

export type BrandTokens = {
  accent: string;
  accentStrong: string;
  accentForeground: string;
};

export function deriveBrandTokens(accent: string, theme: "light" | "dark"): BrandTokens {
  const background = theme === "light" ? "#f7f4ee" : "#191a18";
  const surface = theme === "light" ? "#ffffff" : "#242522";
  let strong = accent;
  const foregroundPreferred = theme === "light" ? "#ffffff" : "#191a18";
  for (let i = 0; i < 24; i += 1) {
    const textOnButton = contrastRatio(foregroundPreferred, strong) >= 4.5;
    const textOnBg = contrastRatio(strong, background) >= 4.5;
    const textOnSurface = contrastRatio(strong, surface) >= 4.5;
    if (textOnButton && textOnBg && textOnSurface) {
      return { accent, accentStrong: strong, accentForeground: foregroundPreferred };
    }
    strong = adjustLightness(strong, theme === "light" ? -8 : 8);
  }
  return {
    accent,
    accentStrong: theme === "light" ? "#7a6342" : "#b49a72",
    accentForeground: foregroundPreferred,
  };
}
