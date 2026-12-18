import { z } from "zod";
import type { ErrorDetail } from "@/lib/errors";

/**
 * Bagian 1 — Auth & Akses
 * Owner: PIC Bagian 1
 * Spec: Milestone 1 Technical Document §4.3 — API #1 (register), #2 (login)
 *
 * Validator hanya memvalidasi bentuk input; jangan taruh aturan bisnis di sini.
 */

export const registerSchema = z.object(
  {
    name: z
      .string({ error: "Nama lengkap wajib diisi" })
      .trim()
      .min(2, "Nama lengkap minimal 2 karakter")
      .max(100, "Nama lengkap maksimal 100 karakter"),
    email: z
      .string({ error: "Email wajib diisi" })
      .trim()
      .toLowerCase()
      .pipe(z.email("Format email tidak valid")),
    password: z
      .string({ error: "Password wajib diisi" })
      .min(8, "Password minimal 8 karakter")
      .max(72, "Password maksimal 72 karakter"),
    role: z.enum(["CANDIDATE", "RECRUITER"], {
      error: "Role harus CANDIDATE atau RECRUITER",
    }),
  },
  { error: "Body request harus berupa objek JSON" },
);

export const loginSchema = z.object(
  {
    email: z
      .string({ error: "Email wajib diisi" })
      .trim()
      .toLowerCase()
      .pipe(z.email("Format email tidak valid")),
    password: z
      .string({ error: "Password wajib diisi" })
      .min(1, "Password wajib diisi"),
  },
  { error: "Body request harus berupa objek JSON" },
);

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

export function formatZodErrors(error: z.ZodError): ErrorDetail[] {
  return error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join(".") : "body",
    message: issue.message,
  }));
}
