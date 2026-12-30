"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  browserLocalPersistence,
  browserSessionPersistence,
  deleteUser,
  GoogleAuthProvider,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth";
import { Chrome, Regex } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import z from "zod";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { BlueprintLorry } from "@/components/shared/blueprint-lorry";
import { DitherField } from "@/components/shared/dots";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/auth-context";
import { googleSignInError, signInError } from "@/lib/auth/sign-in-error";
import { hasProfile } from "@/lib/data/identity";
import { auth } from "@/lib/firebase/firebase-client";
import { ForgotPasswordDialog } from "./forgot-password-dialog";

const formSchema = z.object({
  email: z.string().min(1, "Email is required").email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
  rememberMe: z.boolean().default(false),
});

type FormOutput = z.infer<typeof formSchema>;

/** Only allow same-origin relative paths (open-redirect safe). */
function resolvePostAuthPath(next: string | null): string {
  if (!next) return "/";
  const trimmed = next.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return "/";
  if (trimmed.startsWith("/sign-in")) return "/";
  return trimmed;
}

export default function SignInPage() {
  return (
    <Suspense fallback={null}>
      <SignInForm />
    </Suspense>
  );
}

function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const redirectTo = resolvePostAuthPath(searchParams.get("next"));

  useEffect(() => {
    // Wait for a Google sign-in to be checked before leaving the page, or its
    // "no account" message would be lost.
    if (!loading && user && !isLoading) {
      router.replace(redirectTo);
    }
  }, [loading, user, isLoading, router, redirectTo]);

  const form = useForm({
    defaultValues: {
      email: "",
      password: "",
      rememberMe: false,
    },
    resolver: zodResolver(formSchema),
  });

  async function onSubmit(data: FormOutput) {
    setIsLoading(true);
    try {
      const persistence = data.rememberMe
        ? browserLocalPersistence
        : browserSessionPersistence;
      await setPersistence(auth, persistence);

      await signInWithEmailAndPassword(auth, data.email, data.password);
      router.push(redirectTo);
    } catch (error) {
      console.error("Failed to sign in", error);
      form.setError("root", { message: signInError(error) });
    } finally {
      setIsLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    setIsLoading(true);
    form.clearErrors("root");

    try {
      await setPersistence(auth, browserLocalPersistence);

      const provider = new GoogleAuthProvider();
      // Always ask which account, so a wrong one can be swapped for another.
      provider.setCustomParameters({ prompt: "select_account" });
      const result = await signInWithPopup(auth, provider);

      const user = result.user;

      // Admin-provisioned users are stored under users/{uid}
      const provisioned = await hasProfile(user.uid);

      if (!provisioned) {
        const email = user.email ?? "this Google account";
        // Signs out as well. If it fails, still don't leave them signed in.
        await deleteUser(user).catch((error) => {
          console.error("Failed to remove the unused sign-in", error);
        });
        await auth.signOut();

        form.setError("root", {
          message: `There’s no Stuttgart account for ${email}. Ask an admin to add it, or try another Google account.`,
        });
        return;
      }

      router.push(redirectTo);
    } catch (error) {
      console.error("Failed to sign in with Google", error);
      const message = googleSignInError(error);
      if (message) form.setError("root", { message });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="grid min-h-dvh bg-card font-sans lg:grid-cols-[minmax(0,30rem)_1fr]">
      <div className="flex flex-col">
        <header className="flex h-16 items-center gap-2 px-6 sm:px-10">
          <Regex className="size-6 text-brand" strokeWidth={1.5} />
          <span className="font-bodoni text-2xl font-light text-foreground/80">
            Stuttgart
          </span>
          <ThemeToggle className="-mr-2 ml-auto" />
        </header>

        <main className="flex flex-1 flex-col justify-center gap-8 px-6 py-10 sm:px-10">
          <div className="flex flex-col gap-3">
            <span className="eyebrow">Sign in · Ledger access</span>
            <h1 className="heading text-3xl leading-tight">
              <span className="text-muted-foreground">Welcome back.</span> Sign
              in to continue.
            </h1>
          </div>

          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="flex flex-col gap-4"
            >
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        autoComplete="email"
                        placeholder="name@company.com"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Password</FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        autoComplete="current-password"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <FormField
                  control={form.control}
                  name="rememberMe"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center gap-2 space-y-0 text-sm">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                      <FormLabel className="font-normal">
                        Keep me signed in on this device
                      </FormLabel>
                    </FormItem>
                  )}
                />
                <ForgotPasswordDialog
                  getEmail={() => form.getValues("email")}
                />
              </div>
              {form.formState.errors.root && (
                <div
                  role="alert"
                  className="rounded-md bg-danger-soft px-3 py-2 text-sm font-medium text-destructive"
                >
                  {form.formState.errors.root.message}
                </div>
              )}

              <Button
                type="submit"
                className="mt-2 h-10 w-full"
                disabled={isLoading}
              >
                {isLoading ? "Signing in…" : "Sign in"}
              </Button>
            </form>
          </Form>

          <div className="flex items-center gap-3">
            <span className="h-px flex-1 bg-border" />
            <span className="eyebrow">Or</span>
            <span className="h-px flex-1 bg-border" />
          </div>

          <Button
            variant="outline"
            type="button"
            className="h-10"
            disabled={isLoading}
            onClick={handleGoogleSignIn}
          >
            <Chrome />
            Continue with Google
          </Button>
        </main>

        <footer className="px-6 py-6 sm:px-10">
          <p className="font-mono text-xs text-muted-foreground">
            Accounts are created by your administrator.
          </p>
        </footer>
      </div>

      <aside className="relative hidden overflow-hidden border-l bg-dot-grid lg:flex lg:flex-col lg:justify-end lg:p-10">
        <DitherField className="absolute inset-0 size-full opacity-50 dark:opacity-25" />
        <div className="relative flex w-full max-w-2xl flex-col gap-10 self-center rounded-xl border bg-card p-8 shadow-card lg:my-auto">
          <span className="eyebrow">Finance · Fleet · Operations</span>
          <BlueprintLorry className="h-auto w-full" />
          <p className="heading text-3xl leading-tight">
            <span className="text-muted-foreground">Built like a ledger.</span>{" "}
            Runs your fleet.
          </p>
        </div>
      </aside>
    </div>
  );
}
