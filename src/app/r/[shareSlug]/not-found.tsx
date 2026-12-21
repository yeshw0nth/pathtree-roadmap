import Link from "next/link";
import { FileQuestion } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function PublicRoadmapNotFound() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md items-center justify-center px-4 py-12">
      <Card className="w-full text-center">
        <CardHeader className="items-center">
          <div className="mb-1 flex size-10 items-center justify-center rounded-lg bg-muted text-muted-foreground">
            <FileQuestion className="size-5" />
          </div>
          <CardTitle>Roadmap not found</CardTitle>
          <CardDescription>
            This roadmap may be private, removed, or the link might be incorrect.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 sm:min-h-9"
          >
            Go to PathTree
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
