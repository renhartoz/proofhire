import Link from "next/link";

interface PagePlaceholderProps {
  section: string;
  title: string;
  description: string;
  endpoints?: string[];
}

export function PagePlaceholder({ section, title, description, endpoints }: PagePlaceholderProps) {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 p-8">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-widest text-amber-600">{section}</p>
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-900">{title}</h1>
        <p className="text-zinc-600">{description}</p>
      </div>

      {endpoints?.length ? (
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
          <p className="mb-2 text-sm font-medium text-zinc-700">Endpoint terkait</p>
          <ul className="space-y-1 text-sm text-zinc-600">
            {endpoints.map((endpoint) => (
              <li key={endpoint}>
                <code className="rounded bg-white px-1.5 py-0.5 text-xs text-zinc-800">{endpoint}</code>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <p className="rounded-xl border border-dashed border-zinc-300 p-4 text-sm text-zinc-500">
        Skeleton halaman. Ikuti desain Figma untuk tampilan dan <code>docs/spec.md</code> untuk aturan
        loading / error / success.
      </p>

      <Link className="text-sm font-medium text-blue-600 hover:underline" href="/">
        ← Kembali ke daftar halaman
      </Link>
    </main>
  );
}
