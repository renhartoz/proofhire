import { PagePlaceholder } from "@/components/page-placeholder";

/**
 * Halaman Penilaian (Recruiter) — Bagian 4.
 * Kontrak: docs/spec.md §5 (API #9).
 * Skor akhir dihitung backend, bukan di UI.
 */
export default function AssessmentsPage() {
  return (
    <PagePlaceholder
      section="Bagian 4 — Penilaian & Skor"
      title="Penilaian Karya"
      description="Recruiter pemilik tantangan melihat kiriman, memberi nilai 1–5 per kriteria, dan menerima skor berbobot 0–100."
      endpoints={["POST /api/submissions/[id]/assessments"]}
    />
  );
}
