/**
 * Bagian 1 — Auth Service
 * Owner: PIC Bagian 1
 * Spec: docs/spec.md §4.3 — API #1–#3
 *
 * Aturan bisnis:
 * - normalisasi email (trim + lowercase) dan tolak duplikat dengan 409
 * - hash password bcrypt (rounds 10/12), JANGAN pernah mengembalikan passwordHash
 * - pesan login gagal harus generik (cegah account enumeration)
 *
 * Dilarang import Request/Response di layer ini. Gunakan user.repo.ts + lib/auth.
 */
export {};
