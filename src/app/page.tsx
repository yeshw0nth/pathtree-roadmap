import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { CheckCircle2, GitFork, Share2, Users } from "lucide-react";
import { getCurrentUser } from "@/lib/dal/auth";
import { AppHeader } from "@/components/layout/AppHeader";
import { AuthForm } from "@/components/auth/AuthForm";
import { Skeleton } from "@/components/ui/skeleton";

async function LandingContent() {
  // Explicitly wait for an incoming request before checking auth/env.
  await connection();
  const user = await getCurrentUser();
  if (user) {
    redirect("/dashboard");
  }

  return (
    <>
      <AppHeader showDashboardLink={false} />
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center gap-12 px-4 py-12 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:py-20">
        <section className="flex max-w-xl flex-col gap-6 text-center lg:text-left">
          <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-muted-foreground lg:mx-0">
            <GitFork className="size-3.5 text-foreground" />
            Structured auto-layout roadmaps
          </div>

          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-5xl">
            Map daily routines, sprints, and big goals without canvas chaos.
          </h1>

          <p className="max-w-prose text-base leading-relaxed text-muted-foreground">
            PathTree organizes your milestones along a crisp central spine with
            automatic left and right branches, rich notes, sub-task checklists,
            public cloning, and team editing.
          </p>

          <ul className="grid gap-3 text-left text-sm text-muted-foreground sm:grid-cols-3">
            <li className="flex items-start gap-2 rounded-lg border border-border bg-card p-3">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-foreground" />
              <span>Zero overlaps on mobile &amp; desktop</span>
            </li>
            <li className="flex items-start gap-2 rounded-lg border border-border bg-card p-3">
              <Share2 className="mt-0.5 size-4 shrink-0 text-foreground" />
              <span>Public read-only &amp; 1-click clone</span>
            </li>
            <li className="flex items-start gap-2 rounded-lg border border-border bg-card p-3">
              <Users className="mt-0.5 size-4 shrink-0 text-foreground" />
              <span>Invite teammates with role links</span>
            </li>
          </ul>
        </section>

        <section className="flex w-full max-w-md justify-center">
          <AuthForm nextPath="/dashboard" />
        </section>
      </main>
    </>
  );
}

function LandingFallback() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center gap-8 px-4 py-16 sm:px-6 lg:flex-row lg:justify-between">
      <div className="flex w-full max-w-xl flex-col gap-4">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-4/5" />
        <Skeleton className="h-20 w-full" />
      </div>
      <Skeleton className="h-96 w-full max-w-md rounded-xl" />
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<LandingFallback />}>
      <LandingContent />
    </Suspense>
  );
}
