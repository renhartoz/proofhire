/**
 * Kontrak respons API standar (wajib untuk semua endpoint).
 * Spec: docs/spec.md §2 "Standar Format Respons API"
 */

export type ErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "INTERNAL_ERROR";

export interface ErrorDetail {
  field: string;
  message: string;
}

export interface ApiSuccess<T> {
  success: true;
  message: string;
  data: T;
}

export interface ApiFailure {
  success: false;
  error: {
    code: ErrorCode;
    message: string;
    details?: ErrorDetail[];
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

/**
 * Error yang dilempar dari service/repository dan diterjemahkan route handler
 * menjadi HTTP response. Jangan melempar Error biasa untuk error yang diketahui.
 */
export class AppError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly details?: ErrorDetail[];

  constructor(status: number, code: ErrorCode, message: string, details?: ErrorDetail[]) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function successResponse<T>(data: T, message = "Berhasil", status = 200): Response {
  const body: ApiSuccess<T> = { success: true, message, data };
  return Response.json(body, { status });
}

export function errorResponse(error: unknown): Response {
  if (error instanceof AppError) {
    const body: ApiFailure = {
      success: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
    };
    return Response.json(body, { status: error.status });
  }

  // Jangan bocorkan stack trace / detail internal ke klien.
  console.error("[api] unhandled error:", error);
  const body: ApiFailure = {
    success: false,
    error: { code: "INTERNAL_ERROR", message: "Terjadi kesalahan pada server" },
  };
  return Response.json(body, { status: 500 });
}

/**
 * HANYA untuk route handler skeleton. Hapus pemakaian ini saat endpoint
 * diimplementasikan oleh PIC masing-masing bagian.
 */
export function notImplemented(owner: string): Response {
  return Response.json(
    {
      success: false,
      error: { code: "NOT_IMPLEMENTED", message: `Belum diimplementasikan — ${owner}` },
    },
    { status: 501 },
  );
}
