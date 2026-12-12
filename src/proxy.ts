import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE_NAME, verifyToken } from "@/lib/jwt";

/**
 * Next.js 16 mengganti nama `middleware.ts` menjadi `proxy.ts`.
 * Ini hanya pengecekan optimistis (redirect UX), BUKAN otorisasi final:
 * setiap API route tetap wajib memanggil requireAuth/requireRole.
 *
 * Spec: docs/spec.md §4.5 (Proteksi Route). Padanan `src/middleware.ts` di spec.
 */

const CANDIDATE_HOME = "/candidate/challenges";
const RECRUITER_HOME = "/recruiter/challenges/new";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isCandidateArea = pathname.startsWith("/candidate");
  const isRecruiterArea = pathname.startsWith("/recruiter");

  if (!isCandidateArea && !isRecruiterArea) {
    return NextResponse.next();
  }

  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const session = token ? await verifyToken(token) : null;

  if (!session) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isCandidateArea && session.role !== "CANDIDATE") {
    return NextResponse.redirect(new URL(RECRUITER_HOME, request.url));
  }

  if (isRecruiterArea && session.role !== "RECRUITER") {
    return NextResponse.redirect(new URL(CANDIDATE_HOME, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/candidate/:path*", "/recruiter/:path*"],
};
