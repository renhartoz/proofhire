import { PagePlaceholder } from "@/components/page-placeholder";

/**
 * Halaman Daftar Tantangan (Kandidat) — Bagian 3.
 * Kontrak: docs/spec.md §5 (API #5, #6, #7, #8).
 * Jangan tampilkan criteria / skor ke kandidat.
 */
export default function CandidateChallengesPage() {
  return (
    <PagePlaceholder
      section="Bagian 3 — Lamaran & Kiriman"
      title="Daftar Tantangan"
      description="Kandidat melihat tantangan tersedia, melamar maksimal sekali, lalu mengirim tautan repository dan ringkasan."
      endpoints={[
        "GET /api/challenges",
        "GET /api/challenges/[id]",
        "POST /api/challenges/[id]/apply",
        "POST /api/applications/[id]/submissions",
      ]}
    />
  );
}
