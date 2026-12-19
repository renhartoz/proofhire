import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ProofHire — Seleksi Berbasis Karya",
  description:
    "Recruiter menyusun tantangan dan rubrik berbobot, kandidat mengirim karya, penilaian konsisten.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-[#f7f7f5] text-zinc-900 antialiased">{children}</body>
    </html>
  );
}
