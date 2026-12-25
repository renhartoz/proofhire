import { CircleAlert } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
    <Alert variant="destructive" className="items-start">
      <CircleAlert aria-hidden="true" />
      <AlertTitle>{message}</AlertTitle>
      {visibleDetails.length > 0 ? (
        <AlertDescription>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {visibleDetails.map((detail, index) => (
              <li key={`${detail.field}-${index}`}>{detail.message}</li>
            ))}
          </ul>
        </AlertDescription>
      ) : null}
    </Alert>
  );
}
