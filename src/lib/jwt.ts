import { SignJWT, jwtVerify } from "jose";

/**
 * Utilitas JWT murni (tanpa Prisma / Request / Response).
 * Dipakai oleh route handler DAN src/proxy.ts, jadi file ini harus tetap ringan.
 */

export const AUTH_COOKIE_NAME = "proofhire_token";
export const AUTH_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 hari

export type AuthRole = "CANDIDATE" | "RECRUITER";

export interface JwtPayload {
  sub: string; // user.id
  email: string;
  role: AuthRole;
  iat?: number;
  exp?: number;
}

export interface TokenUser {
  id: string;
  email: string;
  role: AuthRole;
}

function getSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET wajib diisi dan minimal 32 karakter");
  }
  return new TextEncoder().encode(secret);
}

export async function signToken(user: TokenUser): Promise<string> {
  return new SignJWT({ email: user.email, role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(process.env.JWT_EXPIRES_IN ?? "7d")
    .sign(getSecretKey());
}

/**
 * Mengembalikan null untuk token yang tidak valid/kadaluarsa, sehingga pemanggil
 * (proxy/requireAuth) bisa memilih response yang tepat tanpa try/catch.
 */
export async function verifyToken(token: string): Promise<JwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());

    if (typeof payload.sub !== "string" || typeof payload.email !== "string") {
      return null;
    }
    if (payload.role !== "CANDIDATE" && payload.role !== "RECRUITER") {
      return null;
    }

    return {
      sub: payload.sub,
      email: payload.email,
      role: payload.role,
      iat: payload.iat,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}
