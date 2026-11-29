import Link from "next/link";
import { ArrowRight, Building2, CheckSquare, MessageSquare, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <div className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground text-xs font-bold">
              SW
            </div>
            <span>SaaS Workspace</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Sign in
              </Button>
            </Link>
            <Link href="/register">
              <Button size="sm">Get started</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-16 sm:px-6">
        <div className="max-w-2xl space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border bg-muted/50 px-3 py-1 text-xs font-medium text-muted-foreground">
            <ShieldCheck className="size-3.5 text-foreground" />
            PostgreSQL RLS & Multi-Tenant Isolation
          </div>

          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            Projects, tasks, and team chat—isolated per organization.
          </h1>

          <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
            SaaS Workspace gives organizations a unified workspace to manage members,
            organize projects, track tasks, and collaborate in realtime with strict
            database-level tenant isolation and role-based access control.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link href="/workspace">
              <Button size="lg" className="gap-2">
                Open Workspace
                <ArrowRight className="size-4" />
              </Button>
            </Link>
            <Link href="/register">
              <Button variant="outline" size="lg">
                Create Account
              </Button>
            </Link>
          </div>
        </div>

        <div className="mt-16 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border bg-card p-5 space-y-2">
            <Building2 className="size-5 text-muted-foreground" />
            <h2 className="font-medium">Multi-Tenant Organizations</h2>
            <p className="text-sm text-muted-foreground">
              Belong to multiple workspaces with distinct Admin or Member roles per organization.
            </p>
          </div>
          <div className="rounded-xl border bg-card p-5 space-y-2">
            <CheckSquare className="size-5 text-muted-foreground" />
            <h2 className="font-medium">Projects & Tasks</h2>
            <p className="text-sm text-muted-foreground">
              Cross-tenant foreign keys and RLS ensure tasks and projects never leak across tenants.
            </p>
          </div>
          <div className="rounded-xl border bg-card p-5 space-y-2">
            <MessageSquare className="size-5 text-muted-foreground" />
            <h2 className="font-medium">Realtime Channels</h2>
            <p className="text-sm text-muted-foreground">
              Persisted organization conversations streamed live with Supabase Realtime.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
