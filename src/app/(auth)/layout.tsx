import { Check } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

const HIGHLIGHTS = [
  "Tantangan multi-stage dengan rubrik berbobot yang seragam",
  "Kirim karya lewat tautan repositori dan ringkasan",
  "Skor, kelulusan tahap, dan audit log dihitung konsisten oleh backend",
];

/**
 * Shell terpusat untuk halaman autentikasi (/login, /register).
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-background text-foreground lg:grid-cols-[1.05fr_0.95fr]">
      <aside className="relative hidden overflow-hidden border-r border-border bg-card p-10 lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div className="bg-grid-hairline pointer-events-none absolute inset-0 opacity-70" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-brand" />

        <div className="relative flex items-center gap-3">
          <span className="relative flex size-9 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
            P
            <span
              aria-hidden="true"
              className="absolute right-1 bottom-1 size-1.5 rounded-full bg-brand"
            />
          </span>
          <span className="text-lg font-semibold tracking-tight">ProofHire</span>
          <Badge variant="outline">Milestone 2</Badge>
        </div>

        <div className="relative max-w-lg">
          <p className="text-xs font-medium text-muted-foreground">
            Seleksi berbasis karya
          </p>
          <p className="mt-4 text-3xl leading-[1.12] font-semibold tracking-tight xl:text-4xl">
            Bukan sekadar CV.
            <br />
            <span className="text-muted-foreground">Bukti karya yang berbicara.</span>
          </p>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-muted-foreground">
            Recruiter menyusun tantangan multi-stage dan rubrik berbobot. Kandidat
            mengirim karya. Penilaian berjalan konsisten dalam satu alur yang dapat
            diaudit.
          </p>
          <ul className="mt-9 space-y-3 text-sm text-foreground/85">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex items-start gap-3">
                <Check
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-brand"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-muted-foreground">
          ProofHire · Seleksi teknis berbasis bukti karya
        </p>
      </aside>

      <main className="relative flex min-h-dvh flex-col px-5 py-5 sm:px-8 lg:px-12">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 lg:hidden">
            <span className="relative flex size-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
              P
              <span
                aria-hidden="true"
                className="absolute right-1 bottom-1 size-1.5 rounded-full bg-brand"
              />
            </span>
            <span className="text-base font-semibold tracking-tight">ProofHire</span>
          </div>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center py-8">
          <div className="w-full max-w-md">
            <Card className="[--card-spacing:--spacing(7)]">
              <CardContent>{children}</CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
