import { PagePlaceholder } from "@/components/page-placeholder";

/**
 * Halaman Daftar — Bagian 1.
 * Kontrak: docs/spec.md §4.3 (API #1) dan §4.5.
 */
export default function RegisterPage() {
  return (
    <PagePlaceholder
      section="Bagian 1 — Auth & Akses"
      title="Daftar"
      description="Form nama, email, password, dan pilihan role permanen (Kandidat / Recruiter)."
      endpoints={["POST /api/auth/register"]}
    />
  );
}
