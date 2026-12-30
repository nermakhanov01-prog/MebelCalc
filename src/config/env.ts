import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_PUBLIC_URL: z.string().url(),
  DATABASE_URL: z.string().min(1),
  AUTH_MODE: z.enum(["local", "auth_service"]).default("local"),
  SESSION_SECRET: z.string().min(32),
  CSRF_SECRET: z.string().min(32),
  RATE_LIMIT_PEPPER: z.string().min(32),
  MEDIA_ROOT: z.string().min(1),
  TRUST_PROXY_HEADERS: z.enum(["0", "1"]).default("0"),
  AUTH_SERVICE_BASE_URL: z.string().url().optional(),
  AUTH_SERVICE_JWKS_URL: z.string().url().optional(),
  TOKEN_ENCRYPTION_KEY: z.string().regex(/^[0-9a-f]{64}$/),
  ANALYTICS_RETENTION_DAYS: z.coerce.number().int().positive().default(365),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export type AppEnv = z.infer<typeof envSchema>;

let cached: AppEnv | undefined;

export function getEnv(): AppEnv {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ");
    throw new Error(`Invalid environment: ${details}`);
  }
  if (parsed.data.NODE_ENV === "production") {
    if (parsed.data.SESSION_SECRET.includes("replace_with") || parsed.data.SESSION_SECRET.startsWith("dev_")) {
      throw new Error("Production secrets must be replaced");
    }
  }
  cached = parsed.data;
  return cached;
}

export function isProduction(): boolean {
  return getEnv().NODE_ENV === "production";
}
