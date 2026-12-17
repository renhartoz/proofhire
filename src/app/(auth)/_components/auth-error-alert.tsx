import type { ErrorDetail } from "@/lib/errors";

interface AuthErrorAlertProps {
  message: string | null;
  details?: ErrorDetail[];
}

/**
 * Alert error bersama untuk form login dan register.
 * Tidak dirender sama sekali ketika tidak ada pesan error.
 */
export function AuthErrorAlert({ message, details = [] }: AuthErrorAlertProps) {
  if (!message) {
    return null;
  }

  const visibleDetails =
    details.length > 0 && details[0].message === message ? details.slice(1) : details;

  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-lg bg-[#FDF0F0] px-4 py-3">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[#C62828]"
      >
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="8" x2="12" y2="12" />
        <line x1="12" y1="16" x2="12.01" y2="16" />
      </svg>
      <div className="text-sm text-[#C62828]">
        <p>{message}</p>
        {visibleDetails.length > 0 ? (
          <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs text-[#C62828]">
            {visibleDetails.map((detail, index) => (
              <li key={`${detail.field}-${index}`}>{detail.message}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
