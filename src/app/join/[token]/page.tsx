import { Suspense } from "react";
import { requireUser } from "@/lib/dal/auth";
import { AppHeader } from "@/components/layout/AppHeader";
import { JoinInviteCard } from "@/components/roadmap/JoinInviteCard";
import { Skeleton } from "@/components/ui/skeleton";

interface JoinPageProps {
  params: Promise<{ token: string }>;
}

async function JoinContent({ params }: JoinPageProps) {
  const { token } = await params;
  const user = await requireUser(`/join/${token}`);

  return (
    <>
      <AppHeader userEmail={user.email} />
      <main className="mx-auto flex w-full max-w-md flex-1 items-center justify-center px-4 py-12">
        <JoinInviteCard token={token} />
      </main>
    </>
  );
}

export default function JoinPage(props: JoinPageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex w-full max-w-md flex-1 items-center justify-center px-4 py-12">
          <Skeleton className="h-56 w-full rounded-xl" />
        </div>
      }
    >
      <JoinContent {...props} />
    </Suspense>
  );
}
