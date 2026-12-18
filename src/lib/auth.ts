import { AppError } from "@/lib/errors";
import {
  AUTH_COOKIE_NAME,
  AUTH_MAX_AGE_SECONDS,
  signToken,
  verifyToken,
  type AuthRole,
  type JwtPayload,
} from "@/lib/jwt";
import { prisma } from "@/lib/prisma";

/**
 * Helper otorisasi bersama — Bagian 1 (PR #0/#1).
 * Semua route handler WAJIB memakai helper ini agar aturan 401/403 konsisten.
 * Jangan import file ini dari src/proxy.ts (proxy cukup memakai @/lib/jwt).
 */

export { AUTH_COOKIE_NAME, signToken, verifyToken };
export type { AuthRole, JwtPayload };

export interface AuthUser {
  id: string;
  email: string;
  role: AuthRole;
}

function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;

  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) continue;
    const key = part.slice(0, separator).trim();
    if (key === name) {
      const rawValue = part.slice(separator + 1).trim();
      try {
        return decodeURIComponent(rawValue);
      } catch {
        return rawValue;
      }
    }
  }

  return null;
}

/** Cookie `proofhire_token` didahulukan, lalu fallback `Authorization: Bearer`. */
export function getTokenFromRequest(request: Request): string | null {
  const cookieToken = readCookie(request, AUTH_COOKIE_NAME);
  if (cookieToken) return cookieToken;

  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return null;

  const bearerToken = authorization.slice("Bearer ".length).trim();
  return bearerToken || null;
}

/** Lempar 401 bila token tidak ada / tidak valid / kadaluarsa. */
export async function requireAuth(request: Request): Promise<AuthUser> {
  const token = getTokenFromRequest(request);
  if (!token) {
    throw new AppError(401, "UNAUTHORIZED", "Token autentikasi tidak ditemukan");
  }

  const payload = await verifyToken(token);
  if (!payload) {
    throw new AppError(401, "UNAUTHORIZED", "Token tidak valid atau sudah kadaluarsa");
  }

  return { id: payload.sub, email: payload.email, role: payload.role };
}

/** Lempar 403 bila role user tidak sesuai. */
export function requireRole(user: AuthUser, allowedRole: AuthRole): void {
  if (user.role !== allowedRole) {
    throw new AppError(403, "FORBIDDEN", "Anda tidak memiliki akses untuk aksi ini");
  }
}

/** 404 bila tantangan tidak ada, 403 bila bukan milik recruiter tersebut. */
export async function assertChallengeOwner(challengeId: string, recruiterId: string): Promise<void> {
  const challenge = await prisma.challenge.findUnique({
    where: { id: challengeId },
    select: { recruiterId: true },
  });

  if (!challenge) {
    throw new AppError(404, "NOT_FOUND", "Tantangan tidak ditemukan");
  }

  if (challenge.recruiterId !== recruiterId) {
    throw new AppError(403, "FORBIDDEN", "Tantangan ini bukan milik Anda");
  }
}

export function buildAuthCookie(token: string): string {
  const parts = [
    `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "HttpOnly",
    "SameSite=Lax",
    "Path=/",
    `Max-Age=${AUTH_MAX_AGE_SECONDS}`,
  ];

  if (process.env.NODE_ENV === "production") {
    parts.push("Secure");
  }

  return parts.join("; ");
}

export function buildClearAuthCookie(): string {
  const parts = [`${AUTH_COOKIE_NAME}=`, "HttpOnly", "SameSite=Lax", "Path=/", "Max-Age=0"];

  if (process.env.NODE_ENV === "production") {
    parts.push("Secure");
  }

  return parts.join("; ");
}
