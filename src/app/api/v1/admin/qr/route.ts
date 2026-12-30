import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { withTenant } from "@/server/database/tenant";
import { adminError, requireProfileEditor } from "@/server/admin";
import { getEnv } from "@/config/env";

export async function GET(request: Request) {
  try {
    const user = await requireProfileEditor();
    const format = new URL(request.url).searchParams.get("format") === "svg" ? "svg" : "png";
    const tenant = await withTenant(user.tenantId!, (tx) => tx.tenant.findUnique({ where: { id: user.tenantId! } }));
    if (!tenant) throw Object.assign(new Error("NOT_FOUND"), { status: 404 });
    const url = `${getEnv().APP_PUBLIC_URL}/ru/p/${tenant.slug}`;
    if (format === "svg") {
      const svg = await QRCode.toString(url, { type: "svg", margin: 1, width: 512 });
      return new NextResponse(svg, { headers: { "content-type": "image/svg+xml", "cache-control": "no-store" } });
    }
    const png = await QRCode.toBuffer(url, { type: "png", margin: 1, width: 512 });
    return new NextResponse(new Uint8Array(png), { headers: { "content-type": "image/png", "cache-control": "no-store" } });
  } catch (error) {
    return adminError(error);
  }
}
