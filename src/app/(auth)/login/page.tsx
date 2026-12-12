import { PagePlaceholder } from "@/components/page-placeholder";

/**
 * Halaman Masuk — Bagian 1.
 * Kontrak: docs/spec.md §4.3 (API #2) dan §4.5.
 */
export default function LoginPage() {
  return (
    <PagePlaceholder
      section="Bagian 1 — Auth & Akses"
      title="Masuk"
      description="Form email + password dengan state loading, error (pesan generik), dan redirect sesuai role."
      endpoints={["POST /api/auth/login", "GET /api/auth/me"]}
    />
  );
}
