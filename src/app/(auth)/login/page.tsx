"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type SubmitEvent } from "react";
import { AuthErrorAlert } from "../_components/auth-error-alert";
import type { AuthResponse } from "../_types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiClientError, apiFetch } from "@/lib/api-client";
import { getRoleHome } from "@/lib/auth-routes";
import type { ErrorDetail } from "@/lib/errors";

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
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Masuk</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Masuk ke ruang kerja ProofHire untuk melanjutkan.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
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
            autoComplete="current-password"
            disabled={isSubmitting}
            aria-invalid={invalidFields.has("password") || undefined}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Masukkan password"
          />
        </div>

        <AuthErrorAlert message={errorMessage} details={errorDetails} />

        <Button type="submit" disabled={isSubmitting} className="h-11 w-full">
          {isSubmitting ? "Memproses..." : "Masuk"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Belum punya akun?{" "}
        <Link
          href="/register"
          className="rounded-sm font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          Daftar
        </Link>
      </p>
    </div>
  );
}
