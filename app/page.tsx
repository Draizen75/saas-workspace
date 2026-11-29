import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckSquare,
  Lock,
  MessageSquare,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/shared/theme-toggle";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border/70 bg-background/90 backdrop-blur-xs">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-sm font-semibold tracking-tight"
          >
            <div className="flex size-7 items-center justify-center rounded-lg bg-primary text-[11px] font-bold text-primary-foreground">
              SW
            </div>
            <span>SaaS Workspace</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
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

      <main className="relative flex flex-1 flex-col justify-center overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(var(--border)_1px,transparent_1px)] [background-size:20px_20px] opacity-55"
        />

        <div className="relative mx-auto w-full max-w-5xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="max-w-2xl space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-background px-3 py-1 text-xs font-medium text-muted-foreground shadow-[0_1px_2px_0_rgb(0_0_0_/_0.03)]">
              <ShieldCheck className="size-3.5 text-emerald-600" />
              PostgreSQL RLS · Composite FKs · Next.js 16
            </div>

            <h1 className="text-4xl font-semibold tracking-[-0.03em] text-foreground sm:text-5xl sm:leading-[1.08]">
              Projects, tasks, and team chat—strictly isolated per organization.
            </h1>

            <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
              A multi-tenant collaboration workspace built for organizations that
              require verifiable database-level tenant isolation, per-workspace
              RBAC, and realtime communication.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href="/workspace">
                <Button size="lg" className="gap-2">
                  Open Workspace
                  <ArrowRight className="size-4" />
                </Button>
              </Link>
              <Link href="/register">
                <Button variant="outline" size="lg" className="bg-background">
                  Create Account
                </Button>
              </Link>
            </div>
          </div>

          <div className="mt-16 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-border/80 bg-background/95 p-5 shadow-[0_1px_2px_0_rgb(0_0_0_/_0.03)] space-y-2.5">
              <div className="flex size-8 items-center justify-center rounded-lg border border-border/70 bg-muted/40">
                <Building2 className="size-4 text-foreground" />
              </div>
              <h2 className="text-sm font-semibold tracking-tight">
                Multi-Tenant Organizations
              </h2>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Belong to multiple workspaces with distinct Admin or Member roles
                scoped to each organization membership.
              </p>
            </div>

            <div className="rounded-xl border border-border/80 bg-background/95 p-5 shadow-[0_1px_2px_0_rgb(0_0_0_/_0.03)] space-y-2.5">
              <div className="flex size-8 items-center justify-center rounded-lg border border-border/70 bg-muted/40">
                <CheckSquare className="size-4 text-foreground" />
              </div>
              <h2 className="text-sm font-semibold tracking-tight">
                Projects &amp; Task Workflows
              </h2>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Composite foreign keys and RLS policies guarantee tasks and
                projects can never reference another tenant.
              </p>
            </div>

            <div className="rounded-xl border border-border/80 bg-background/95 p-5 shadow-[0_1px_2px_0_rgb(0_0_0_/_0.03)] space-y-2.5">
              <div className="flex size-8 items-center justify-center rounded-lg border border-border/70 bg-muted/40">
                <MessageSquare className="size-4 text-foreground" />
              </div>
              <h2 className="text-sm font-semibold tracking-tight">
                Persisted Realtime Chat
              </h2>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Authenticated Supabase Realtime channels stream live messages
                backed by PostgreSQL persistence.
              </p>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border/70 pt-6 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="size-3.5" />
              Server-verified JWT sessions
            </span>
            <span>Zero cross-tenant foreign key leaks</span>
            <span>Super Admin tenant governance console</span>
          </div>
        </div>
      </main>
    </div>
  );
}
