import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/dal/auth";
import { getPublicRoadmapData } from "@/lib/dal/roadmaps";
import { AppHeader } from "@/components/layout/AppHeader";
import { PublicRoadmapView } from "@/components/roadmap/PublicRoadmapView";
import { Skeleton } from "@/components/ui/skeleton";

interface PublicRoadmapPageProps {
  params: Promise<{ shareSlug: string }>;
}

async function PublicRoadmapContent({ params }: PublicRoadmapPageProps) {
  const { shareSlug } = await params;
  const [data, user] = await Promise.all([
    getPublicRoadmapData(shareSlug),
    getCurrentUser(),
  ]);

  if (!data) {
    notFound();
  }

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <>
      <AppHeader userEmail={user?.email} showDashboardLink={Boolean(user)} />
      <PublicRoadmapView
        roadmap={data.roadmap}
        canvasData={data.canvasData}
        todayIso={todayIso}
        isAuthenticated={Boolean(user)}
      />
    </>
  );
}

export default function PublicRoadmapPage(props: PublicRoadmapPageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex h-[calc(100vh-3.5rem)] w-full flex-col items-center justify-center gap-6 bg-canvas-bg px-4">
          <Skeleton className="h-12 w-full max-w-xl rounded-2xl" />
          <Skeleton className="h-32 w-64 rounded-2xl" />
        </div>
      }
    >
      <PublicRoadmapContent {...props} />
    </Suspense>
  );
}
