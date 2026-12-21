import { Skeleton } from "@/components/ui/skeleton";

export default function RoadmapLoading() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <div className="h-14 border-b border-border bg-background" />
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6">
        <Skeleton className="h-36 w-full rounded-xl" />
        <div className="flex flex-col gap-6">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="grid items-center gap-4 md:grid-cols-[1fr_18rem_1fr]"
            >
              <Skeleton className="hidden h-16 w-full max-w-xs justify-self-end rounded-xl md:block" />
              <Skeleton className="h-20 w-full rounded-xl" />
              <Skeleton className="hidden h-16 w-full max-w-xs rounded-xl md:block" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
