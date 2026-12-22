import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser, getSafeRedirectPath } from "@/lib/dal/auth";
import { AppHeader } from "@/components/layout/AppHeader";
import { AuthForm } from "@/components/auth/AuthForm";
import { Mascot } from "@/components/ui/mascot";
import { Skeleton } from "@/components/ui/skeleton";

interface LoginPageProps {
  searchParams: Promise<{ next?: string | string[] }>;
}

async function LoginContent({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const rawNext = Array.isArray(params.next) ? params.next[0] : params.next;
  const safeNext = getSafeRedirectPath(rawNext, "/dashboard");

  const user = await getCurrentUser();
  if (user) {
    redirect(safeNext);
  }

  return (
    <>
      <AppHeader showDashboardLink={false} />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-12 sm:px-6">
        <div className="flex items-center gap-3 text-center sm:text-left">
          <Mascot pose="point" size={68} seed="login-stubby" label="Stubby welcoming you to sign in" />
          <div>
            <p className="font-hand text-xl font-bold text-foreground">Open your notebook</p>
            <p className="text-xs text-muted-foreground">Pick up right where your roadmap left off.</p>
          </div>
        </div>
        <AuthForm nextPath={safeNext} />
      </main>
    </>
  );
}

export default function LoginPage(props: LoginPageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex w-full max-w-md flex-1 items-center justify-center px-4 py-12">
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      }
    >
      <LoginContent {...props} />
    </Suspense>
  );
}
