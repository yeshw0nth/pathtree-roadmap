import { Skeleton } from "@/components/ui/skeleton";

export default function RoadmapLoading() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <div className="h-14 border-b border-border bg-background" />
      <div className="relative flex flex-1 flex-col items-center justify-center gap-6 bg-canvas-bg p-4">
        <Skeleton className="absolute top-3 h-11 w-full max-w-2xl rounded-2xl" />
        <Skeleton className="h-24 w-60 rounded-2xl" />
        <div className="hidden gap-12 md:flex">
          <Skeleton className="h-20 w-56 rounded-2xl" />
          <Skeleton className="h-20 w-56 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
