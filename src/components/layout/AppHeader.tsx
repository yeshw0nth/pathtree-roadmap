import Link from "next/link";
import { GitFork, LogOut } from "lucide-react";
import { signOutAction } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

interface AppHeaderProps {
  userEmail?: string | null;
  showDashboardLink?: boolean;
}

export function AppHeader({
  userEmail,
  showDashboardLink = true,
}: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-xs">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-4">
          <Link
            href={userEmail ? "/dashboard" : "/"}
            className="flex shrink-0 items-center gap-2 font-semibold tracking-tight text-foreground transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md px-1 py-1"
          >
            <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <GitFork className="size-4" />
            </span>
            <span className="text-sm sm:text-base">PathTree</span>
          </Link>

          {userEmail && showDashboardLink && (
            <Link
              href="/dashboard"
              className="hidden text-sm font-medium text-muted-foreground transition-colors hover:text-foreground sm:inline-flex"
            >
              Dashboard
            </Link>
          )}
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <ThemeToggle />

          {userEmail ? (
            <>
              <span className="hidden max-w-44 truncate text-xs text-muted-foreground md:inline-block">
                {userEmail}
              </span>
              <form action={signOutAction}>
                <Button
                  type="submit"
                  variant="ghost"
                  size="sm"
                  className="min-h-11 sm:min-h-8 gap-1.5 text-muted-foreground hover:text-foreground"
                >
                  <LogOut className="size-4" />
                  <span className="hidden sm:inline">Sign out</span>
                </Button>
              </form>
            </>
          ) : (
            <Link
              href="/login"
              className="inline-flex min-h-11 sm:min-h-8 items-center rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
