import { cookies } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CircleAlert } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { AUTH_COOKIE_NAME, verifyToken } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { findRecruiterDisplayName } from "@/repositories/application-summary.repo";
import { getRecruiterApplicationSummary } from "@/services/application-summary.service";
import { applicationIdParamSchema } from "@/validators/assessment.schema";
import { ApplicationSummaryView } from "./_components/application-summary-view";
import type { ApplicationSummaryData } from "./_types";

interface PageProps {
  params: Promise<{ id: string }>;
}

function AccessDeniedState({ message }: { message: string }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-12 text-foreground">
      <Card className="w-full max-w-md rounded-2xl text-center">
        <CardContent>
          <div className="mx-auto mb-3 flex size-11 items-center justify-center rounded-xl bg-destructive-bg text-destructive-fg">
            <CircleAlert aria-hidden="true" className="size-5" />
          </div>
          <h1 className="text-lg font-bold tracking-tight text-foreground">Akses ditolak</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {message}
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex h-11 items-center rounded-xl border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            Kembali ke beranda
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}

export default async function RecruiterApplicationSummaryPage({
  params,
}: PageProps) {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;

  if (!token) {
    redirect("/login");
  }

  const payload = await verifyToken(token);
  if (!payload) {
    redirect("/login");
  }

  if (payload.role !== "RECRUITER") {
    return (
      <AccessDeniedState message="Halaman ringkasan hasil penilaian hanya dapat diakses oleh recruiter." />
    );
  }

  const rawParams = await params;
  const parsedParams = applicationIdParamSchema.safeParse(rawParams);
  if (!parsedParams.success) {
    notFound();
  }

  let data: ApplicationSummaryData | null = null;
  let forbiddenMessage: string | null = null;
  let isMissing = false;

  try {
    data = await getRecruiterApplicationSummary(
      parsedParams.data.id,
      payload.sub,
    );
  } catch (error: unknown) {
    if (error instanceof AppError) {
      if (error.status === 404) {
        isMissing = true;
      } else if (error.status === 403) {
        forbiddenMessage = error.message;
      } else {
        throw error;
      }
    } else {
      throw error;
    }
  }

  if (isMissing) {
    notFound();
  }

  if (forbiddenMessage || !data) {
    return (
      <AccessDeniedState
        message={
          forbiddenMessage ?? "Anda tidak berhak mengakses ringkasan lamaran ini."
        }
      />
    );
  }

  const recruiter = await findRecruiterDisplayName(payload.sub);

  return (
    <ApplicationSummaryView
      initialData={data}
      recruiterName={recruiter?.name ?? payload.email}
    />
  );
}
