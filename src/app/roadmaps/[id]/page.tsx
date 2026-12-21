import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/dal/auth";
import { getRoadmapEditorData } from "@/lib/dal/roadmaps";
import { validatePublicEnv } from "@/lib/env";
import { getSafeAppUrl } from "@/lib/roadmap-utils";
import { AppHeader } from "@/components/layout/AppHeader";
import { RoadmapEditorShell } from "@/components/roadmap/RoadmapEditorShell";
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
      <RoadmapEditorShell data={data} todayIso={todayIso} appUrl={appUrl} />
    </>
  );
}

export default function RoadmapPage(props: RoadmapPageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
          <Skeleton className="h-32 w-full rounded-xl" />
          <div className="flex flex-col items-center gap-6">
            <Skeleton className="h-20 w-full max-w-xs rounded-xl" />
            <Skeleton className="h-20 w-full max-w-xs rounded-xl" />
            <Skeleton className="h-20 w-full max-w-xs rounded-xl" />
          </div>
        </div>
      }
    >
      <RoadmapContent {...props} />
    </Suspense>
  );
}
