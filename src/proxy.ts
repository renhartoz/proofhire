import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE_NAME, verifyToken } from "@/lib/jwt";
import { CANDIDATE_HOME, getRoleHome, RECRUITER_HOME } from "@/lib/auth-routes";

/**
 * Next.js 16 mengganti nama `middleware.ts` menjadi `proxy.ts`.
 * Ini hanya pengecekan optimistis (redirect UX), BUKAN otorisasi final:
 * setiap API route tetap wajib memanggil requireAuth/requireRole.
 *
 * Spec: Milestone 1 Technical Document §4.5 (Proteksi Route). Padanan `src/middleware.ts` di spec.
 */

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const session = token ? await verifyToken(token) : null;

  const isRoot = pathname === "/";
  const isAuthPage = pathname === "/login" || pathname === "/register";
  const isCandidateArea = pathname === "/candidate" || pathname.startsWith("/candidate/");
  const isRecruiterArea = pathname === "/recruiter" || pathname.startsWith("/recruiter/");

  if (isRoot) {
    const target = session ? getRoleHome(session.role) : "/login";
    return NextResponse.redirect(new URL(target, request.url));
  }

  if (isAuthPage) {
    if (!session) {
      return NextResponse.next();
    }
    return NextResponse.redirect(new URL(getRoleHome(session.role), request.url));
  }

  if (isCandidateArea) {
    if (!session) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    if (session.role !== "CANDIDATE") {
      return NextResponse.redirect(new URL(RECRUITER_HOME, request.url));
    }
    return NextResponse.next();
  }

  if (isRecruiterArea) {
    if (!session) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    if (session.role !== "RECRUITER") {
      return NextResponse.redirect(new URL(CANDIDATE_HOME, request.url));
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/login", "/register", "/candidate/:path*", "/recruiter/:path*"],
};
