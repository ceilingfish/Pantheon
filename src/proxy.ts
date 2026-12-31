import { type NextRequest, NextResponse } from "next/server";
import {
  ACCESS_COOKIE,
  createPictureKey,
  isValidPictureKey,
  isValidToken,
} from "@/lib/access/token";

/** Railway calls /health without a cookie. */
const PUBLIC_PATHS = ["/login", "/health"];

/** Keeps out anybody who hasn't entered the passcode. */
export function proxy(request: NextRequest) {
  const { pathname, search, searchParams } = request.nextUrl;
  if (isValidToken(request.cookies.get(ACCESS_COOKIE)?.value)) {
    return pathname === "/_next/image" ? optimisePicture(request) : NextResponse.next();
  }
  if (
    PUBLIC_PATHS.includes(pathname) ||
    (pathname.startsWith("/monsters/") &&
      isValidPictureKey(pathname, searchParams.get("key")))
  ) {
    return NextResponse.next();
  }

  // Only somebody opening a page can use the login page. Pictures, server
  // actions and scripts are refused.
  const opensPage =
    ["GET", "HEAD"].includes(request.method) &&
    request.headers.get("accept")?.includes("text/html");
  if (!opensPage) return new NextResponse("Forbidden", { status: 403 });

  const login = new URL("/login", request.url);
  login.searchParams.set("redirect_uri", pathname + search);
  return NextResponse.redirect(login);
}

/**
 * The image optimiser fetches the picture through this proxy, but without the
 * cookie. Signing the picture's address shows that the cookie has been checked.
 */
function optimisePicture(request: NextRequest) {
  const url = request.nextUrl.clone();
  const picture = url.searchParams.get("url");
  if (!picture?.startsWith("/monsters/")) return NextResponse.next();
  url.searchParams.set("url", `${picture}?key=${createPictureKey(picture)}`);
  return NextResponse.rewrite(url);
}

export const config = {
  // The login page needs its scripts and styles. Image optimisation isn't left
  // out, as it could be used to fetch the pictures.
  matcher: "/((?!_next/static/|favicon\\.ico$).*)",
};
