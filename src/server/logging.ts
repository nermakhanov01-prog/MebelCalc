import "server-only";
import { getEnv } from "@/config/env";

const PHONE = /\+?7[\d\s()-]{9,16}/g;
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

function mask(value: string): string {
  return value.replace(PHONE, "+7***").replace(EMAIL, "***@***");
}

export function log(level: "debug" | "info" | "warn" | "error", message: string, extra?: Record<string, unknown>): void {
  const order = { debug: 10, info: 20, warn: 30, error: 40 };
  if (order[level] < order[getEnv().LOG_LEVEL]) return;
  const payload = {
    level,
    message: mask(message),
    time: new Date().toISOString(),
    ...Object.fromEntries(
      Object.entries(extra ?? {}).map(([key, value]) => [key, typeof value === "string" ? mask(value) : value]),
    ),
  };
  const line = JSON.stringify(payload);
  if (level === "error") console.error(line);
  else console.log(line);
}
