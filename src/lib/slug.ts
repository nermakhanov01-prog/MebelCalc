const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$/;

export const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "p",
  "ru",
  "kk",
  "login",
  "preview",
  "static",
  "media",
  "health",
  "favicon",
  "robots",
  "sitemap",
  "platform",
  "privacy",
]);

export function isValidSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug) && !slug.includes("--") && !RESERVED_SLUGS.has(slug);
}
