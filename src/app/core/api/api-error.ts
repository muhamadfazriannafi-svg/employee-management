import { HttpErrorResponse } from '@angular/common/http';

/** Shape of every error body produced by the BFF. */
interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: { errors?: Record<string, string> };
  };
}

/** Turns an HTTP failure into the message the UI should show. */
export function apiErrorMessage(
  error: unknown,
  fallback = 'Terjadi kesalahan. Coba lagi.',
): string {
  if (error instanceof HttpErrorResponse) {
    const body = error.error as ApiErrorBody | null;
    if (body?.error?.message) {
      return body.error.message;
    }
    if (error.status === 0) {
      return 'Tidak dapat terhubung ke server. Pastikan BFF berjalan.';
    }
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}

/** Field-level validation errors returned with a 422 response. */
export function apiFieldErrors(error: unknown): Record<string, string> {
  if (error instanceof HttpErrorResponse) {
    const body = error.error as ApiErrorBody | null;
    return body?.error?.details?.errors ?? {};
  }
  return {};
}

/**
 * Machine-readable error code (`department_in_use`, `duplicate_username`, …).
 *
 * The delete flows use it to tell "blocked by children" apart from a plain
 * failure, so they can offer a reassignment instead of just showing an error.
 */
export function apiErrorCode(error: unknown): string | null {
  if (error instanceof HttpErrorResponse) {
    const body = error.error as ApiErrorBody | null;
    return body?.error?.code ?? null;
  }
  return null;
}
