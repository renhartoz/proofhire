"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type SubmitEvent } from "react";
import { ApiClientError, apiFetch } from "@/lib/api-client";
import { getRoleHome } from "@/lib/auth-routes";
import type { ErrorDetail } from "@/lib/errors";
import { AuthErrorAlert } from "../_components/auth-error-alert";
import type { AuthResponse } from "../_types";

type RegisterRole = "CANDIDATE" | "RECRUITER";

const ROLE_OPTIONS: Array<{
  value: RegisterRole;
  label: string;
  description: string;
}> = [
  {
    value: "CANDIDATE",
    label: "Kandidat",
    description: "Mengerjakan tantangan dan mengirim karya.",
  },
  {
    value: "RECRUITER",
    label: "Recruiter",
    description: "Menyusun tantangan dan menilai karya.",
  },
];

/**
 * Halaman Daftar — Bagian 1.
 * Kontrak: Milestone 1 Technical Document §4.3 (API #1) dan §4.5.
 */
export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<RegisterRole>("CANDIDATE");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<ErrorDetail[]>([]);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [redirectTo, setRedirectTo] = useState<string | null>(null);

  const invalidFields = new Set(errorDetails.map((detail) => detail.field));

  useEffect(() => {
    if (!redirectTo) return;

    const timer = window.setTimeout(() => {
      router.replace(redirectTo);
      router.refresh();
    }, 700);

    return () => window.clearTimeout(timer);
  }, [redirectTo, router]);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setErrorDetails([]);
    setSuccessMessage(null);
    setRedirectTo(null);
    setIsSubmitting(true);

    try {
      const data = await apiFetch<AuthResponse>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, password, role }),
      });

      setSuccessMessage("Registrasi berhasil. Mengalihkan ke halaman utama...");
      setRedirectTo(getRoleHome(data.user.role));
    } catch (error) {
      if (error instanceof ApiClientError) {
        setErrorMessage(error.message || "Registrasi gagal. Periksa kembali data Anda.");
        setErrorDetails(error.details ?? []);
      } else {
        setErrorMessage("Tidak dapat terhubung ke server. Periksa koneksi, lalu coba lagi.");
      }
      setIsSubmitting(false);
    }
  }

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Daftar</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Buat akun ProofHire untuk mulai menggunakan platform.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="name" className="mb-1.5 block text-xs font-medium text-zinc-700">
            Nama Lengkap
          </label>
          <input
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            disabled={isSubmitting}
            aria-invalid={invalidFields.has("name") || undefined}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Nama lengkap"
            className="w-full rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm text-zinc-900 shadow-sm transition placeholder:text-zinc-400 focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/5 focus:outline-none disabled:bg-zinc-50 disabled:opacity-70"
          />
        </div>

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
            autoComplete="new-password"
            minLength={8}
            maxLength={72}
            disabled={isSubmitting}
            aria-invalid={invalidFields.has("password") || undefined}
            aria-describedby="password-hint"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Minimal 8 karakter"
            className="w-full rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm text-zinc-900 shadow-sm transition placeholder:text-zinc-400 focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/5 focus:outline-none disabled:bg-zinc-50 disabled:opacity-70"
          />
          <p id="password-hint" className="mt-1 text-xs text-zinc-500">
            Gunakan 8–72 karakter.
          </p>
        </div>

        <fieldset
          disabled={isSubmitting}
          aria-describedby="role-note"
          aria-invalid={invalidFields.has("role") || undefined}
        >
          <legend className="mb-1.5 block text-xs font-medium text-zinc-700">Peran</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {ROLE_OPTIONS.map((option) => {
              const isSelected = role === option.value;
              return (
                <label
                  key={option.value}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3.5 py-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-zinc-900 has-[:focus-visible]:ring-offset-2 ${
                    isSelected
                      ? "border-zinc-900 bg-zinc-50"
                      : "border-zinc-200 bg-white hover:border-zinc-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="role"
                    value={option.value}
                    checked={isSelected}
                    onChange={() => setRole(option.value)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-zinc-900 focus-visible:outline-none"
                  />
                  <span className="block">
                    <span className="block text-sm font-medium text-zinc-900">{option.label}</span>
                    <span className="mt-0.5 block text-xs text-zinc-500">
                      {option.description}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          <p id="role-note" className="mt-1.5 text-xs text-zinc-500">
            Peran tidak dapat diubah setelah mendaftar.
          </p>
        </fieldset>

        {successMessage ? (
          <div
            role="status"
            className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            {successMessage}
          </div>
        ) : null}

        <AuthErrorAlert message={errorMessage} details={errorDetails} />

        <button
          type="submit"
          disabled={isSubmitting}
          className="h-11 w-full rounded-xl bg-zinc-900 px-4 text-sm font-medium text-white shadow-[0_12px_28px_-14px_rgba(24,24,27,0.7)] transition-all hover:bg-zinc-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-zinc-400"
        >
          {successMessage ? "Mengalihkan..." : isSubmitting ? "Mendaftar..." : "Daftar"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-zinc-500">
        Sudah punya akun?{" "}
        <Link href="/login" className="font-medium text-zinc-900 hover:underline">
          Masuk
        </Link>
      </p>
    </div>
  );
}
