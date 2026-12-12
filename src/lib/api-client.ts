import type { ApiResponse, ErrorDetail } from "@/lib/errors";

/**
 * Wrapper fetch untuk Client Components.
 * - Selalu mengirim cookie sesi (credentials: same-origin).
 * - Melempar ApiClientError jika envelope `success: false` atau HTTP error.
 * - Hanya untuk browser; Server Component memanggil service langsung.
 */

export class ApiClientError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: ErrorDetail[];

  constructor(message: string, options: { code: string; status: number; details?: ErrorDetail[] }) {
    super(message);
    this.name = "ApiClientError";
    this.code = options.code;
    this.status = options.status;
    this.details = options.details;
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(path, { ...init, headers, credentials: "same-origin" });

  let body: ApiResponse<T> | null = null;
  try {
    body = (await response.json()) as ApiResponse<T>;
  } catch {
    // Biarkan null; ditangani sebagai respons tidak valid di bawah.
  }

  if (!response.ok || !body || body.success === false) {
    const failure = body && body.success === false ? body.error : null;
    throw new ApiClientError(failure?.message ?? `Permintaan gagal (HTTP ${response.status})`, {
      code: failure?.code ?? "INTERNAL_ERROR",
      status: response.status,
      details: failure?.details,
    });
  }

  return body.data;
}
