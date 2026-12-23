import type { AuthRole } from "@/lib/jwt";

/**
 * Helper murni (tanpa Prisma/Request) untuk path beranda per role.
 * Dipakai oleh src/proxy.ts dan halaman auth agar string tidak terduplikasi.
 */

export const CANDIDATE_HOME = "/candidate/challenges";
export const RECRUITER_HOME = "/recruiter/challenges/new";

export function getRoleHome(role: AuthRole): string {
  return role === "CANDIDATE" ? CANDIDATE_HOME : RECRUITER_HOME;
}
