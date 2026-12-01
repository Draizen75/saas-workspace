"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  CheckCircle2,
  FolderKanban,
  Lock,
  MessageSquare,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BrandLogo } from "@/components/shared/brand-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

const registerSchema = loginSchema.extend({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters"),
});

function getSafeRedirectTarget(): string {
  if (typeof window === "undefined") {
    return "/workspace";
  }
  const next = new URLSearchParams(window.location.search).get("next");
  if (next && next.startsWith("/") && !next.startsWith("//")) {
    return next;
  }
  return "/workspace";
}

type LoginValues = z.infer<typeof loginSchema>;
type RegisterValues = z.infer<typeof registerSchema>;

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const isRegister = mode === "register";

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(isRegister ? registerSchema : loginSchema) as never,
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
    },
  });

  async function onSubmit(values: LoginValues | RegisterValues) {
    setServerError(null);
    setInfoMessage(null);
    const supabase = createClient();

    if (isRegister) {
      const regValues = values as RegisterValues;
      const nextTarget = getSafeRedirectTarget();
      const emailRedirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextTarget)}`;
      const { data, error } = await supabase.auth.signUp({
        email: regValues.email,
        password: regValues.password,
        options: {
          emailRedirectTo,
          data: {
            full_name: regValues.fullName,
          },
        },
      });

      if (error) {
        setServerError(error.message);
        return;
      }

      if (!data.session) {
        setInfoMessage(
          "Account created. Please check your email to confirm your address before signing in."
        );
        return;
      }

      router.push(getSafeRedirectTarget());
      return;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    });

    if (error) {
      setServerError(error.message);
      return;
    }

    let destination = getSafeRedirectTarget();
    if (destination === "/workspace" && data.user) {
      const [{ data: platformRole }, { count: membershipCount }] =
        await Promise.all([
          supabase
            .from("platform_roles")
            .select("role")
            .eq("user_id", data.user.id)
            .eq("role", "super_admin")
            .maybeSingle(),
          supabase
            .from("memberships")
            .select("id", { count: "exact", head: true })
            .eq("user_id", data.user.id),
        ]);

      if (platformRole && (membershipCount ?? 0) === 0) {
        destination = "/platform";
      }
    }

    router.push(destination);
  }

  return (
    <div className="relative grid min-h-screen bg-muted/25 lg:grid-cols-2">
      {/* Left column: Form */}
      <div className="relative flex flex-col items-center justify-center px-4 py-10 sm:px-8 lg:px-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(var(--border)_1px,transparent_1px)] [background-size:20px_20px] opacity-45"
        />
        <div className="relative w-full max-w-[400px] space-y-6">
          <div className="text-center lg:text-left">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-sm font-semibold tracking-tight"
            >
              <BrandLogo size={28} />
              <span>SaaS Workspace</span>
            </Link>
          </div>

          <Card className="p-6 shadow-[0_8px_30px_rgb(0_0_0_/_0.04)]">
            <CardHeader className="pb-1">
              <CardTitle className="text-lg tracking-[-0.02em]">
                {isRegister ? "Create your account" : "Welcome back"}
              </CardTitle>
              <CardDescription>
                {isRegister
                  ? "Create a personal account to start or join an organization."
                  : "Sign in to access your isolated workspaces."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                {isRegister && (
                  <div className="space-y-1.5">
                    <Label htmlFor="fullName">Full name</Label>
                    <Input
                      id="fullName"
                      placeholder="Alex Rivera"
                      autoComplete="name"
                      {...register("fullName")}
                    />
                    {errors.fullName && (
                      <p className="text-xs text-destructive">
                        {errors.fullName.message}
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="email">Work email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@company.com"
                    autoComplete="email"
                    {...register("email")}
                  />
                  {errors.email && (
                    <p className="text-xs text-destructive">
                      {errors.email.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    autoComplete={isRegister ? "new-password" : "current-password"}
                    {...register("password")}
                  />
                  {errors.password && (
                    <p className="text-xs text-destructive">
                      {errors.password.message}
                    </p>
                  )}
                </div>

                {serverError && (
                  <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-400">
                    {serverError}
                  </div>
                )}

                {infoMessage && (
                  <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-400">
                    {infoMessage}
                  </div>
                )}

                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  {isSubmitting
                    ? isRegister
                      ? "Creating account..."
                      : "Signing in..."
                    : isRegister
                      ? "Create account"
                      : "Sign in"}
                </Button>
              </form>

              <p className="mt-5 border-t border-border/60 pt-4 text-center text-xs text-muted-foreground">
                {isRegister ? (
                  <>
                    Already have an account?{" "}
                    <Link
                      href="/login"
                      onClick={(event) => {
                        const next = getSafeRedirectTarget();
                        if (next !== "/workspace") {
                          event.preventDefault();
                          router.push(`/login?next=${encodeURIComponent(next)}`);
                        }
                      }}
                      className="font-medium text-foreground hover:underline"
                    >
                      Sign in
                    </Link>
                  </>
                ) : (
                  <>
                    Don&apos;t have an account?{" "}
                    <Link
                      href="/register"
                      onClick={(event) => {
                        const next = getSafeRedirectTarget();
                        if (next !== "/workspace") {
                          event.preventDefault();
                          router.push(`/register?next=${encodeURIComponent(next)}`);
                        }
                      }}
                      className="font-medium text-foreground hover:underline"
                    >
                      Create account
                    </Link>
                  </>
                )}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Right column: Product & security showcase (desktop only) */}
      <aside className="relative hidden overflow-hidden border-l border-border/70 bg-card/60 lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-primary/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 size-80 rounded-full bg-primary/10 blur-3xl"
        />

        <div className="relative flex items-center justify-between">
          <div className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-background/80 px-3 py-1 text-xs font-medium text-muted-foreground shadow-xs">
            <Sparkles className="size-3.5 text-primary" />
            Multi-Tenant SaaS Platform
          </div>
          <span className="text-xs font-medium text-muted-foreground">
            PostgreSQL RLS · Realtime
          </span>
        </div>

        <div className="relative my-auto space-y-8 py-8">
          <div className="space-y-3">
            <h2 className="text-3xl font-semibold tracking-[-0.03em] text-foreground">
              {isRegister
                ? "Launch isolated team workspaces in seconds."
                : "One account. Every organization isolated."}
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              Manage projects, track tasks, collaborate in real-time channels,
              and enforce strict tenant boundaries backed by PostgreSQL Row-Level
              Security.
            </p>
          </div>

          <div className="rounded-2xl border border-border/80 bg-background/90 p-5 shadow-[0_12px_36px_rgb(0_0_0_/_0.06)] space-y-4">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <FolderKanban className="size-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    Acme Engineering
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Isolated Tenant · Pro Plan
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                RLS Active
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-border/70 bg-muted/30 p-3">
                <p className="text-[11px] text-muted-foreground">
                  Active Projects
                </p>
                <p className="mt-1 text-lg font-semibold tabular-nums">12</p>
              </div>
              <div className="rounded-xl border border-border/70 bg-muted/30 p-3">
                <p className="text-[11px] text-muted-foreground">
                  Team Channel
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold">
                  <MessageSquare className="size-3.5 text-primary" /># general
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              {[
                {
                  icon: ShieldCheck,
                  text: "Database-enforced tenant isolation & composite FKs",
                },
                {
                  icon: Lock,
                  text: "Per-organization Admin & Member role boundaries",
                },
                {
                  icon: CheckCircle2,
                  text: "Live activity audit trail & targeted notifications",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.text}
                    className="flex items-center gap-2.5 text-xs text-muted-foreground"
                  >
                    <Icon className="size-3.5 shrink-0 text-primary" />
                    <span>{item.text}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="relative flex items-center justify-between border-t border-border/60 pt-5 text-xs text-muted-foreground">
          <span>Server-verified auth &amp; RBAC</span>
          <span>End-to-end tenant isolation</span>
        </div>
      </aside>
    </div>
  );
}
