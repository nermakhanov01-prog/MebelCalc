import { NextResponse } from "next/server";
import { createPublicLead } from "@/server/services/leads";
import { clientIp, jsonError, readJsonBody } from "@/server/security/http";

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  try {
    const body = await readJsonBody(request);
    const key = request.headers.get("idempotency-key") ?? "";
    const result = await createPublicLead(slug, body, key, clientIp(request));
    return NextResponse.json({ id: result.id, number: result.number }, { status: result.replayed ? 200 : 201 });
  } catch (error) {
    const err = error as { status?: number; message?: string; fields?: Record<string, string> };
    return jsonError(err.message ?? "INTERNAL", err.status ?? 500, err.fields);
  }
}
