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
        nodes={data.nodes}
        tasks={data.tasks}
        links={data.links}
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
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="mx-auto h-20 w-full max-w-xs rounded-xl" />
        </div>
      }
    >
      <PublicRoadmapContent {...props} />
    </Suspense>
  );
}
