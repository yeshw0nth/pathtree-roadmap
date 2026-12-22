import { Suspense } from "react";
import { requireUser } from "@/lib/dal/auth";
import { getDashboardData } from "@/lib/dal/roadmaps";
import { dashboardFilterSchema } from "@/lib/schemas/roadmap";
import { AppHeader } from "@/components/layout/AppHeader";
import { RoadmapGrid } from "@/components/dashboard/RoadmapGrid";
import { Skeleton } from "@/components/ui/skeleton";

interface DashboardPageProps {
  searchParams: Promise<{
    type?: string | string[];
    q?: string | string[];
  }>;
}

async function DashboardContent({ searchParams }: DashboardPageProps) {
  const user = await requireUser("/dashboard");
  const rawParams = await searchParams;

  const parsedFilters = dashboardFilterSchema.parse({
    type: Array.isArray(rawParams.type) ? rawParams.type[0] : rawParams.type,
    q: Array.isArray(rawParams.q) ? rawParams.q[0] : rawParams.q,
  });

  const { myRoadmaps, sharedRoadmaps } = await getDashboardData(
    user.id,
    parsedFilters,
  );
  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <>
      <AppHeader userEmail={user.email} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        <RoadmapGrid
          myRoadmaps={myRoadmaps}
          sharedRoadmaps={sharedRoadmaps}
          activeType={parsedFilters.type}
          activeQuery={parsedFilters.q}
          todayIso={todayIso}
        />
      </main>
    </>
  );
}

export default function DashboardPage(props: DashboardPageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6">
          <div className="flex items-center justify-between">
            <Skeleton className="h-9 w-48" />
            <Skeleton className="h-9 w-36" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-8 w-16" />
            <Skeleton className="h-8 w-16" />
            <Skeleton className="h-8 w-20" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-48 w-full rounded-xl" />
            <Skeleton className="h-48 w-full rounded-xl" />
            <Skeleton className="h-48 w-full rounded-xl" />
          </div>
        </div>
      }
    >
      <DashboardContent {...props} />
    </Suspense>
  );
}
