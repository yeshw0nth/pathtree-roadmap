"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { z } from "zod";
import { err, ok, type ActionResult } from "@/lib/action-result";
import { getSafeRedirectPath } from "@/lib/dal/auth";
import { validatePublicEnv } from "@/lib/env";
import { getSafeAppUrl } from "@/lib/roadmap-utils";
import {
  signInSchema,
  signUpSchema,
  zodFieldErrors,
} from "@/lib/schemas/roadmap";
import { createClient } from "@/lib/supabase/server";

export type SignInInput = z.input<typeof signInSchema>;
export type SignUpInput = z.input<typeof signUpSchema>;

export async function signInAction(
  input: SignInInput,
): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) {
    return err("Please check your email and password.", zodFieldErrors(parsed.error));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    console.error(
      JSON.stringify({
        event: "auth_sign_in_failed",
        route: "signInAction",
        code: error.code ?? "auth_error",
      }),
    );
    return err("Invalid email or password. Please try again.");
  }

  revalidatePath("/", "layout");
  return ok({ redirectTo: getSafeRedirectPath(parsed.data.next, "/dashboard") });
}

export async function signUpAction(
  input: SignUpInput,
): Promise<ActionResult<{ needsEmailConfirmation: boolean }>> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) {
    return err("Please check your registration details.", zodFieldErrors(parsed.error));
  }

  const env = validatePublicEnv();
  const appUrl = getSafeAppUrl(env?.NEXT_PUBLIC_APP_URL);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${appUrl}/dashboard`,
    },
  });

  if (error) {
    console.error(
      JSON.stringify({
        event: "auth_sign_up_failed",
        route: "signUpAction",
        code: error.code ?? "auth_error",
      }),
    );
    if (error.message.toLowerCase().includes("already registered")) {
      return err("An account with this email already exists. Try signing in.");
    }
    return err("Could not create your account right now. Please try again.");
  }

  if (data.session) {
    revalidatePath("/", "layout");
  }

  return ok({ needsEmailConfirmation: !data.session });
}

export async function signOutAction(): Promise<never> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}
