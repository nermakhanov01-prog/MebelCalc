import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";
import { routing } from "./i18n/routing";

const intl = createMiddleware(routing);

export default function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/") {
    return NextResponse.redirect(new URL("/ru", request.url));
  }
  return intl(request);
}

export const config = {
  matcher: "/((?!api|media|_next|_vercel|.*\\..*).*)",
};
