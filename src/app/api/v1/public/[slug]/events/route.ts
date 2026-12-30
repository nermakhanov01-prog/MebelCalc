import { NextResponse } from "next/server";
import { recordPublicEvent } from "@/server/services/analytics";
import { clientIp, jsonError, readJsonBody } from "@/server/security/http";

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  try {
    const body = (await readJsonBody(request, 8_192)) as Record<string, unknown>;
    await recordPublicEvent(slug, body, clientIp(request), request.headers.get("user-agent") ?? "");
    return NextResponse.json({ ok: true });
  } catch (error) {
    const err = error as { status?: number; message?: string };
    return jsonError(err.message ?? "INTERNAL", err.status ?? 500);
  }
}
