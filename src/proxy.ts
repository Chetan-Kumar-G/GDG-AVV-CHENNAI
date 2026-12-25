import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/auth/token";

// Fast, optimistic redirects based on the signed cookie only.
// The real checks (account still active, role still admin) happen in lib/auth/dal.ts.

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value).catch(() => null);
  const to = (path: string) => NextResponse.redirect(new URL(path, req.url));

  // /login is not matched on purpose: a signed but stale cookie (member removed) must still reach it.
  if (!session) return to("/login");
  if (session.mcp && pathname !== "/change-password") return to("/change-password");
  if (pathname.startsWith("/admin") && session.role !== "admin") return to("/dashboard");
  if (pathname.startsWith("/events") && session.role === "guest") return to("/dashboard");
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*", "/change-password", "/events/:slug/board", "/events/:slug/attendees/:path*", "/events/:slug/scan", "/events/:slug/attendance", "/events/:slug/volunteers", "/checkin/:path*", "/leaderboard", "/ctf/:path*"],
};
