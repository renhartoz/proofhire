import { AppShell } from "@/components/app-shell";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function ApplicationSummaryLoading() {
  return (
    <AppShell role="RECRUITER">
      <main className="min-w-0 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
        <div className="mx-auto w-full max-w-7xl">
          <div className="border-b border-border pb-6">
            <Skeleton className="h-3.5 w-48" />
            <Skeleton className="mt-3 h-8 w-64" />
            <Skeleton className="mt-2 h-4 w-80 max-w-full" />
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Skeleton className="h-28 w-full rounded-2xl" />
            <Skeleton className="h-28 w-full rounded-2xl" />
            <Skeleton className="h-28 w-full rounded-2xl" />
          </div>

          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-7">
              <Skeleton className="h-4 w-28" />
              <Card size="sm" className="rounded-2xl">
                <CardContent className="space-y-3">
                  <Skeleton className="h-5 w-1/2" />
                  <Skeleton className="h-16 w-full" />
                </CardContent>
              </Card>
              <Card size="sm" className="rounded-2xl">
                <CardContent className="space-y-3">
                  <Skeleton className="h-5 w-1/2" />
                  <Skeleton className="h-40 w-full" />
                </CardContent>
              </Card>
            </div>

            <div className="space-y-3 lg:col-span-5">
              <Skeleton className="h-4 w-24" />
              <Card className="rounded-2xl">
                <CardContent className="space-y-4">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </main>
    </AppShell>
  );
}
