"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { signInAction, signUpAction } from "@/lib/actions/auth";
import type { FieldErrors } from "@/lib/action-result";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tape } from "@/components/ui/tape";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface AuthFormProps {
  nextPath?: string;
}

export function AuthForm({ nextPath = "/dashboard" }: AuthFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(
    null,
  );
  const [isPending, startTransition] = useTransition();

  function handleModeChange(nextMode: string) {
    if (nextMode === "signin" || nextMode === "signup") {
      setMode(nextMode);
      setErrorMessage(null);
      setFieldErrors({});
      setConfirmationEmail(null);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});

    startTransition(async () => {
      if (mode === "signin") {
        const result = await signInAction({ email, password, next: nextPath });
        if (!result.ok) {
          setErrorMessage(result.error);
          setFieldErrors(result.fieldErrors ?? {});
          return;
        }
        router.push(result.data.redirectTo);
        router.refresh();
        return;
      }

      const result = await signUpAction({ email, password });
      if (!result.ok) {
        setErrorMessage(result.error);
        setFieldErrors(result.fieldErrors ?? {});
        return;
      }

      if (result.data.needsEmailConfirmation) {
        setConfirmationEmail(email.trim());
        setPassword("");
        return;
      }

      router.push(nextPath);
      router.refresh();
    });
  }

  if (confirmationEmail) {
    return (
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="mb-1 flex size-10 items-center justify-center rounded-lg border border-status-done-border bg-status-done text-status-done-fg">
            <CheckCircle2 className="size-5" />
          </div>
          <CardTitle>Check your inbox</CardTitle>
          <CardDescription>
            We sent a confirmation link to{" "}
            <span className="font-medium text-foreground">
              {confirmationEmail}
            </span>
            . Open it to activate your account and start building roadmaps.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full sm:min-h-9"
            onClick={() => {
              setConfirmationEmail(null);
              setMode("signin");
            }}
          >
            Back to Sign In
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="relative w-full max-w-md border border-sketch-ink/30 sketch-wobble sketch-shadow pt-5">
      <div className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2">
        <Tape kind="masking" length={64} height={16} seed="auth-card-tape" />
      </div>
      <CardHeader>
        <CardTitle className="font-hand text-2xl font-bold tracking-tight">
          {mode === "signin" ? "Welcome back" : "Create your PathTree account"}
        </CardTitle>
        <CardDescription>
          {mode === "signin"
            ? "Sign in to access your roadmaps and shared workspaces."
            : "Start planning structured goals, sprints, and learning paths."}
        </CardDescription>
      </CardHeader>

      <CardContent>
        <Tabs value={mode} onValueChange={handleModeChange} className="gap-4">
          <TabsList className="grid w-full grid-cols-2 h-10">
            <TabsTrigger value="signin" className="min-h-8">
              Sign In
            </TabsTrigger>
            <TabsTrigger value="signup" className="min-h-8">
              Sign Up
            </TabsTrigger>
          </TabsList>

          <TabsContent value={mode}>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                >
                  {errorMessage}
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor={`auth-email-${mode}`}
                  className="text-sm font-medium text-foreground"
                >
                  Email
                </label>
                <Input
                  id={`auth-email-${mode}`}
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="min-h-11 sm:min-h-9"
                  aria-invalid={Boolean(fieldErrors.email)}
                />
                {fieldErrors.email?.[0] && (
                  <p className="text-xs text-destructive">
                    {fieldErrors.email[0]}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor={`auth-password-${mode}`}
                  className="text-sm font-medium text-foreground"
                >
                  Password
                </label>
                <Input
                  id={`auth-password-${mode}`}
                  type="password"
                  autoComplete={
                    mode === "signin" ? "current-password" : "new-password"
                  }
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === "signin"
                      ? "Enter your password"
                      : "At least 8 characters"
                  }
                  className="min-h-11 sm:min-h-9"
                  aria-invalid={Boolean(fieldErrors.password)}
                />
                {fieldErrors.password?.[0] && (
                  <p className="text-xs text-destructive">
                    {fieldErrors.password[0]}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                disabled={isPending}
                className="mt-1 min-h-11 w-full sm:min-h-9"
              >
                {isPending && <Loader2 className="size-4 animate-spin" />}
                {mode === "signin" ? "Sign In" : "Create Account"}
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
