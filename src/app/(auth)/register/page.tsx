"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type SubmitEvent } from "react";
import { AuthErrorAlert } from "../_components/auth-error-alert";
import type { AuthResponse } from "../_types";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiClientError, apiFetch } from "@/lib/api-client";
import { getRoleHome } from "@/lib/auth-routes";
import type { ErrorDetail } from "@/lib/errors";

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
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Daftar</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Buat akun ProofHire untuk mulai menggunakan platform.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="name">Nama Lengkap</Label>
          <Input
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            disabled={isSubmitting}
            aria-invalid={invalidFields.has("name") || undefined}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Nama lengkap"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            disabled={isSubmitting}
            aria-invalid={invalidFields.has("email") || undefined}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="nama@email.com"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input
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
          />
          <p id="password-hint" className="text-xs text-muted-foreground">
            Gunakan 8–72 karakter.
          </p>
        </div>

        <fieldset
          disabled={isSubmitting}
          aria-describedby="role-note"
          aria-invalid={invalidFields.has("role") || undefined}
        >
          <legend className="mb-1.5 text-xs font-medium text-foreground">Peran</legend>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {ROLE_OPTIONS.map((option) => {
              const isSelected = role === option.value;
              return (
                <label
                  key={option.value}
                  className={`flex min-h-16 cursor-pointer items-start gap-2.5 rounded-lg border px-3.5 py-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background ${
                    isSelected
                      ? "border-primary bg-muted"
                      : "border-border bg-card hover:border-foreground/25"
                  }`}
                >
                  <input
                    type="radio"
                    name="role"
                    value={option.value}
                    checked={isSelected}
                    onChange={() => setRole(option.value)}
                    className="mt-0.5 size-4 shrink-0 accent-primary focus-visible:outline-none"
                  />
                  <span className="block">
                    <span className="block text-sm font-medium text-foreground">
                      {option.label}
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                      {option.description}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          <p id="role-note" className="mt-1.5 text-xs text-muted-foreground">
            Peran tidak dapat diubah setelah mendaftar.
          </p>
        </fieldset>

        {successMessage ? (
          <Alert variant="success">
            <AlertDescription className="text-success-fg">{successMessage}</AlertDescription>
          </Alert>
        ) : null}

        <AuthErrorAlert message={errorMessage} details={errorDetails} />

        <Button type="submit" disabled={isSubmitting} className="h-11 w-full">
          {successMessage ? "Mengalihkan..." : isSubmitting ? "Mendaftar..." : "Daftar"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Sudah punya akun?{" "}
        <Link
          href="/login"
          className="rounded-sm font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          Masuk
        </Link>
      </p>
    </div>
  );
}
