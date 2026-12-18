import { prisma } from "@/lib/prisma";
import type { User } from "@/generated/prisma/client";
import type { UserRole } from "@/generated/prisma/enums";

/**
 * Bagian 1 — User Repository
 * Spec: Milestone 1 Technical Document §4.3
 *
 * Hanya operasi query Prisma untuk tabel users.
 * Tanpa logika HTTP, bcrypt, maupun aturan bisnis.
 */

export const userPublicSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
} as const;

export type PublicUser = Pick<User, "id" | "name" | "email" | "role" | "createdAt">;

/**
 * Mengambil baris user lengkap (termasuk `passwordHash`) berdasarkan email.
 * Hanya untuk kebutuhan internal autentikasi — jangan kembalikan langsung ke API.
 */
export async function findUserByEmail(email: string): Promise<User | null> {
  return prisma.user.findUnique({
    where: { email },
  });
}

export async function findUserById(id: string): Promise<PublicUser | null> {
  return prisma.user.findUnique({
    where: { id },
    select: userPublicSelect,
  });
}

export interface CreateUserInput {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
}

export async function createUser(data: CreateUserInput): Promise<PublicUser> {
  return prisma.user.create({
    data,
    select: userPublicSelect,
  });
}
