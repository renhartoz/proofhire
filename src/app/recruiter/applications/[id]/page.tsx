import { cookies } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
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
    <main className="flex min-h-screen items-center justify-center bg-[#f7f7f5] px-4 py-12 text-zinc-900">
      <div className="w-full max-w-md rounded-3xl border border-zinc-200/80 bg-white p-8 text-center shadow-[0_20px_60px_-42px_rgba(24,24,27,0.35)]">
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-red-200 bg-red-50 text-red-600">
          !
        </div>
        <h1 className="text-base font-semibold text-zinc-900">Akses ditolak</h1>
        <p className="mt-1.5 text-xs leading-relaxed text-zinc-500">
          {message}
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex items-center rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-50"
        >
          Kembali ke beranda
        </Link>
      </div>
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