import Link from "next/link";

const pages = [
  {
    href: "/login",
    title: "Masuk",
    owner: "Bagian 1 — Auth & Akses",
    note: "Form login, state loading/error, redirect sesuai role.",
  },
  {
    href: "/register",
    title: "Daftar",
    owner: "Bagian 1 — Auth & Akses",
    note: "Pilih role permanen CANDIDATE / RECRUITER.",
  },
  {
    href: "/candidate/challenges",
    title: "Daftar Tantangan (Kandidat)",
    owner: "Bagian 3 — Lamaran & Kiriman",
    note: "Lihat tantangan, lamar, kirim repository + ringkasan.",
  },
  {
    href: "/recruiter/challenges/new",
    title: "Buat Tantangan (Recruiter)",
    owner: "Bagian 2 — Tantangan & Rubrik",
    note: "Form tantangan + tahap 1 + rubrik berbobot 100%.",
  },
  {
    href: "/recruiter/assessments",
    title: "Penilaian (Recruiter)",
    owner: "Bagian 4 — Penilaian & Skor",
    note: "Nilai 1–5 per kriteria, skor berbobot 0–100.",
  },
];

export default function Home() {
  return (
    <main className="mx-auto min-h-screen max-w-5xl px-6 py-16">
      <header className="mb-12 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-amber-600">ProofHire · Milestone 1</p>
        <h1 className="text-4xl font-semibold tracking-tight text-zinc-900">Seleksi Berbasis Karya</h1>
        <p className="max-w-2xl text-zinc-600">
          Skeleton aplikasi untuk kerja paralel 4 bagian. Setiap halaman dan endpoint memiliki pemilik yang
          jelas — lihat <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs">README.md</code>.
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2">
        {pages.map((page) => (
          <Link
            key={page.href}
            href={page.href}
            className="group rounded-2xl border border-zinc-200 bg-white p-6 transition hover:border-zinc-400 hover:shadow-sm"
          >
            <p className="text-xs font-medium text-zinc-500">{page.owner}</p>
            <h2 className="mt-2 text-lg font-semibold text-zinc-900 group-hover:underline">{page.title}</h2>
            <p className="mt-1 text-sm text-zinc-600">{page.note}</p>
            <p className="mt-4 text-xs text-zinc-400">{page.href}</p>
          </Link>
        ))}
      </section>

      <footer className="mt-12 border-t border-zinc-200 pt-6 text-sm text-zinc-500">
        Status: skeleton — API mengembalikan <code>501 NOT_IMPLEMENTED</code> sampai bagiannya dikerjakan.
      </footer>
    </main>
  );
}
