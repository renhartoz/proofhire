import { compare, hash } from "bcryptjs";
import { randomUUID } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import type { User } from "@/generated/prisma/client";
import { AppError } from "@/lib/errors";
import { signToken } from "@/lib/jwt";
import * as userRepo from "@/repositories/user.repo";
import type { PublicUser } from "@/repositories/user.repo";
import type { LoginInput, RegisterInput } from "@/validators/auth.schema";

/**
 * Bagian 1 — Auth Service
 * Owner: PIC Bagian 1
 * Spec: Milestone 1 Technical Document §4.3 — API #1–#3
 *
 * Aturan bisnis:
 * - normalisasi email (trim + lowercase) dan tolak duplikat dengan 409
 * - hash password bcrypt (rounds 10), JANGAN pernah mengembalikan passwordHash
 * - pesan login gagal harus generik (cegah account enumeration)
 *
 * Dilarang import Request/Response di layer ini. Gunakan user.repo.ts + lib/auth.
 */

export interface AuthResult {
  user: PublicUser;
  token: string;
}

const BCRYPT_ROUNDS = 10;
// Hash bcrypt cost-10 untuk password dummy; dipakai saat email tidak ditemukan
// agar login tetap menjalankan compare dengan biaya serupa (mengurangi timing side-channel).
const DUMMY_PASSWORD_HASH = "$2b$10$0KEuJoUOGz3YCBhtdBqEo.3eZTeEnzK7yjPcsvQomeg4zUx0dP4Aa";
const DUPLICATE_EMAIL_MESSAGE = "Email sudah terdaftar";
const INVALID_CREDENTIALS_MESSAGE = "Email atau password salah";
const USER_NOT_FOUND_MESSAGE = "Pengguna tidak ditemukan";

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function isUniqueConstraintViolation(error: unknown): error is Prisma.PrismaClientKnownRequestError {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

export async function registerUser(input: RegisterInput): Promise<AuthResult> {
  const email = normalizeEmail(input.email);

  const existing = await userRepo.findUserByEmail(email);
  if (existing) {
    throw new AppError(409, "CONFLICT", DUPLICATE_EMAIL_MESSAGE);
  }

  const passwordHash = await hash(input.password, BCRYPT_ROUNDS);
  const id = randomUUID();
  // Tanda tangani token sebelum menulis user: jika konfigurasi JWT bermasalah,
  // tidak ada baris user yatim yang tertinggal di database.
  const token = await signToken({ id, email, role: input.role });

  let createdUser: PublicUser;
  try {
    createdUser = await userRepo.createUser({
      id,
      name: input.name.trim(),
      email,
      passwordHash,
      role: input.role,
    });
  } catch (error) {
    if (isUniqueConstraintViolation(error)) {
      throw new AppError(409, "CONFLICT", DUPLICATE_EMAIL_MESSAGE);
    }
    throw error;
  }

  return { user: createdUser, token };
}

export async function loginUser(input: LoginInput): Promise<AuthResult> {
  const existing = await userRepo.findUserByEmail(normalizeEmail(input.email));
  const passwordMatches = await compare(
    input.password,
    existing?.passwordHash ?? DUMMY_PASSWORD_HASH,
  );
  if (!existing || !passwordMatches) {
    throw new AppError(401, "UNAUTHORIZED", INVALID_CREDENTIALS_MESSAGE);
  }

  const user = toPublicUser(existing);
  const token = await signToken({ id: user.id, email: user.email, role: user.role });
  return { user, token };
}

export async function getCurrentUser(userId: string): Promise<PublicUser> {
  const user = await userRepo.findUserById(userId);
  if (!user) {
    throw new AppError(401, "UNAUTHORIZED", USER_NOT_FOUND_MESSAGE);
  }
  return user;
}
