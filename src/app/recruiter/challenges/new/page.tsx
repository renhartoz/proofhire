import { PagePlaceholder } from "@/components/page-placeholder";

/**
 * Halaman Buat Tantangan (Recruiter) — Bagian 2.
 * Kontrak: docs/spec.md §5 (API #4).
 * Total bobot criteria wajib tepat 100%.
 */
export default function NewChallengePage() {
  return (
    <PagePlaceholder
      section="Bagian 2 — Tantangan & Rubrik"
      title="Buat Tantangan"
      description="Form judul, posisi, deskripsi, instruksi tahap 1, dan rubrik berbobot (total wajib 100%)."
      endpoints={["POST /api/challenges"]}
    />
  );
}
