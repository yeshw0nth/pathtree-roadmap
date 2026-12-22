import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { CheckCircle2, GitFork, Share2, Users } from "lucide-react";
import { getCurrentUser } from "@/lib/dal/auth";
import { AppHeader } from "@/components/layout/AppHeader";
import { AuthForm } from "@/components/auth/AuthForm";
import { Mascot } from "@/components/ui/mascot";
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
          <div className="flex flex-col items-center gap-3 lg:flex-row lg:items-center">
            <Mascot pose="wave" size={76} seed="landing-stubby" label="Stubby waving hello" />
            <div className="inline-flex items-center gap-2 rounded-full border border-sketch-ink/30 bg-card px-3 py-1 text-xs font-medium text-muted-foreground sketch-shadow-sm">
              <GitFork className="size-3.5 text-foreground" />
              Looseleaf Paper Studio · v3
            </div>
          </div>

          <h1 className="font-hand text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            Map daily routines, sprints, and big goals on a playful paper canvas.
          </h1>

          <p className="max-w-prose text-base leading-relaxed text-muted-foreground">
            PathTree blends freeform sketch nodes, sticky notes, hand-drawn stamps,
            rich checklists, public cloning, and team editing — with instant 1-click Tidy &amp; Untidy.
          </p>

          <ul className="grid gap-3 text-left text-sm text-muted-foreground sm:grid-cols-3">
            <li className="flex items-start gap-2 rounded-lg border border-sketch-ink/25 bg-card p-3 sketch-shadow-sm">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-status-done-fg" />
              <span>Drag, sprout &amp; tidy effortlessly</span>
            </li>
            <li className="flex items-start gap-2 rounded-lg border border-sketch-ink/25 bg-card p-3 sketch-shadow-sm">
              <Share2 className="mt-0.5 size-4 shrink-0 text-foreground" />
              <span>Public read-only &amp; 1-click clone</span>
            </li>
            <li className="flex items-start gap-2 rounded-lg border border-sketch-ink/25 bg-card p-3 sketch-shadow-sm">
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
