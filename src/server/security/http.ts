import "server-only";
import { NextResponse } from "next/server";
import { getEnv } from "@/config/env";

export function jsonError(code: string, status: number, fields?: Record<string, string>): NextResponse {
  return NextResponse.json({ error: { code, fields } }, { status });
}

export async function readJsonBody(request: Request, maxBytes = 32_768): Promise<unknown> {
  const buffer = Buffer.from(await request.arrayBuffer());
  if (buffer.byteLength > maxBytes) {
    throw Object.assign(new Error("PAYLOAD_TOO_LARGE"), { status: 413 });
  }
  if (buffer.byteLength === 0) return {};
  return JSON.parse(buffer.toString("utf8")) as unknown;
}

export function clientIp(request: Request): string {
  if (getEnv().TRUST_PROXY_HEADERS === "1") {
    const forwarded = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    if (forwarded) return forwarded;
  }
  return "local";
}

export function assertSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return request.headers.get("sec-fetch-site") === "same-origin" || request.headers.get("sec-fetch-site") === "none";
  try {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    return Boolean(host && new URL(origin).host === host);
  } catch {
    return false;
  }
}
