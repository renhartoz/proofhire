/**
 * Bagian 3 — Submission Service
 * Owner: PIC Bagian 3
 * Spec: docs/spec.md §5 — API #7–#8
 *
 * Aturan bisnis:
 * - buat application; unique (challengeId, candidateId) -> 409
 * - verifikasi lamaran milik kandidat (403)
 * - simpan submission + update status APPLIED -> SUBMITTED dalam satu transaksi
 * - tolak kiriman kedua pada tahap yang sama (409)
 *
 * Dilarang import Request/Response di layer ini.
 */
export {};
