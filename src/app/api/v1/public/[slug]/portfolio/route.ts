import { NextResponse } from "next/server";
import { loadPublishedProfile } from "@/server/services/profile";

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const locale = new URL(request.url).searchParams.get("locale") ?? "ru";
  const profile = await loadPublishedProfile(slug, locale);
  if (!profile) return NextResponse.json({ error: { code: "NOT_FOUND" } }, { status: 404 });
  return NextResponse.json({ categories: profile.categories, items: profile.portfolio });
}
