/**
 * Bagian 4 — Assessment Service
 * Owner: PIC Bagian 4
 * Spec: docs/spec.md §5 — API #9
 *
 * Aturan bisnis:
 * - hanya recruiter pemilik tantangan dari submission tersebut (403)
 * - semua criterion tahap 1 wajib dinilai dengan bilangan bulat 1..5
 * - total_score = round(SUM(weight * score / 5), 2)  -> Decimal(5, 2)
 * - simpan assessment + assessment_scores + update status ASSESSED dalam satu transaksi
 *
 * Dilarang import Request/Response di layer ini.
 */
export {};
