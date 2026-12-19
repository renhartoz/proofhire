"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type SubmitEvent } from "react";
import { ApiClientError, apiFetch } from "@/lib/api-client";
import { getRoleHome } from "@/lib/auth-routes";
import type { ErrorDetail } from "@/lib/errors";
import { AuthErrorAlert } from "../_components/auth-error-alert";
import type { AuthResponse } from "../_types";

/**
 * Halaman Masuk — Bagian 1.
 * Kontrak: Milestone 1 Technical Document §4.3 (API #2) dan §4.5.
 */
export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<ErrorDetail[]>([]);

  const invalidFields = new Set(errorDetails.map((detail) => detail.field));

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setErrorDetails([]);
    setIsSubmitting(true);

    try {
      const data = await apiFetch<AuthResponse>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });

      router.replace(getRoleHome(data.user.role));
      router.refresh();
    } catch (error) {
      if (error instanceof ApiClientError) {
        setErrorMessage(error.message || "Email atau password salah");
        setErrorDetails(error.details ?? []);
      } else {
        setErrorMessage("Tidak dapat terhubung ke server. Periksa koneksi, lalu coba lagi.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Masuk</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Masuk ke ruang kerja ProofHire untuk melanjutkan.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-zinc-700">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            disabled={isSubmitting}
            aria-invalid={invalidFields.has("email") || undefined}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="nama@email.com"
            className="w-full rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm text-zinc-900 shadow-sm transition placeholder:text-zinc-400 focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/5 focus:outline-none disabled:bg-zinc-50 disabled:opacity-70"
          />
        </div>

        <div>
          <label htmlFor="password" className="mb-1.5 block text-xs font-medium text-zinc-700">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            disabled={isSubmitting}
            aria-invalid={invalidFields.has("password") || undefined}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Masukkan password"
            className="w-full rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm text-zinc-900 shadow-sm transition placeholder:text-zinc-400 focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/5 focus:outline-none disabled:bg-zinc-50 disabled:opacity-70"
          />
        </div>

        <AuthErrorAlert message={errorMessage} details={errorDetails} />

        <button
          type="submit"
          disabled={isSubmitting}
          className="h-11 w-full rounded-xl bg-zinc-900 px-4 text-sm font-medium text-white shadow-[0_12px_28px_-14px_rgba(24,24,27,0.7)] transition-all hover:bg-zinc-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-zinc-400"
        >
          {isSubmitting ? "Memproses..." : "Masuk"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-zinc-500">
        Belum punya akun?{" "}
        <Link href="/register" className="font-medium text-zinc-900 hover:underline">
          Daftar
        </Link>
      </p>
    </div>
  );
}
