import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/dal/auth";
import { getRoadmapEditorData } from "@/lib/dal/roadmaps";
import { validatePublicEnv } from "@/lib/env";
import { getSafeAppUrl } from "@/lib/roadmap-utils";
import { AppHeader } from "@/components/layout/AppHeader";
import { SketchRoadmapWorkspace } from "@/components/canvas/SketchRoadmapWorkspace";
import { Skeleton } from "@/components/ui/skeleton";

interface RoadmapPageProps {
  params: Promise<{ id: string }>;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function RoadmapContent({ params }: RoadmapPageProps) {
  const { id } = await params;
  const user = await requireUser(`/roadmaps/${id}`);

  if (!UUID_REGEX.test(id)) {
    notFound();
  }

  const data = await getRoadmapEditorData(id, user.id);
  if (!data) {
    notFound();
  }

  const env = validatePublicEnv();
  const appUrl = getSafeAppUrl(env?.NEXT_PUBLIC_APP_URL);
  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <>
      <AppHeader userEmail={user.email} />
      <SketchRoadmapWorkspace
        data={data}
        todayIso={todayIso}
        appUrl={appUrl}
        currentUserId={user.id}
        currentUserEmail={user.email}
      />
    </>
  );
}

export default function RoadmapPage(props: RoadmapPageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex h-[calc(100vh-3.5rem)] w-full flex-col items-center justify-center gap-6 bg-canvas-bg px-4">
          <Skeleton className="h-12 w-full max-w-xl rounded-2xl" />
          <Skeleton className="h-32 w-64 rounded-2xl" />
        </div>
      }
    >
      <RoadmapContent {...props} />
    </Suspense>
  );
}
