import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Bell,
  Building2,
  CheckCircle2,
  CheckSquare,
  Database,
  Layers,
  Lock,
  MessageSquare,
  Shield,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ThemeToggle } from "@/components/shared/theme-toggle";

const features = [
  {
    icon: Building2,
    title: "Multi-Tenant Organizations",
    description:
      "Users can belong to multiple workspaces with distinct Admin or Member roles scoped strictly to each membership.",
  },
  {
    icon: CheckSquare,
    title: "Projects & Task Workflows",
    description:
      "Track deliverables, priorities, assignees, and due dates with live Realtime sync and optimistic updates.",
  },
  {
    icon: MessageSquare,
    title: "Persisted Realtime Chat",
    description:
      "Organization-wide #general channels powered by Supabase Realtime, PostgreSQL persistence, unsend, and delete-for-me.",
  },
  {
    icon: Bell,
    title: "Targeted Notifications",
    description:
      "High-signal alerts for task assignments, status updates, and workspace invites—never noisy self-notifications.",
  },
  {
    icon: Activity,
    title: "Live Activity Audit Trail",
    description:
      "Monitor project and task creation, status transitions, and deletions in real time across your organization.",
  },
  {
    icon: Zap,
    title: "Instant Optimistic UI",
    description:
      "Next.js 16 Partial Prerendering and optimistic state updates keep every interaction responsive with automatic rollback.",
  },
];

const securityPillars = [
  {
    icon: Database,
    title: "Composite Foreign Keys & RLS",
    description:
      "Every tenant-owned table enforces row-level security and composite foreign keys so tasks, messages, and notifications can never cross organization boundaries.",
  },
  {
    icon: Lock,
    title: "Server-Verified JWT Sessions",
    description:
      "Next.js 16 Proxy refreshes sessions safely while Route Handlers and Server Components verify auth via supabase.auth.getUser() on every request.",
  },
  {
    icon: Shield,
    title: "Super Admin Governance",
    description:
      "Platform-level Super Admins can inspect global metrics, manage users, and suspend or reactivate organizations without bypassing tenant boundaries.",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Sticky Navbar */}
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2 text-sm font-semibold tracking-tight sm:gap-2.5"
          >
            <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary text-[11px] font-bold text-primary-foreground shadow-xs">
              SW
            </div>
            <span className="truncate">SaaS Workspace</span>
          </Link>

          <nav className="hidden items-center gap-6 text-xs font-medium text-muted-foreground md:flex">
            <a
              href="#features"
              className="transition-colors hover:text-foreground"
            >
              Features
            </a>
            <a
              href="#security"
              className="transition-colors hover:text-foreground"
            >
              Security
            </a>
            <a
              href="#architecture"
              className="transition-colors hover:text-foreground"
            >
              Architecture
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <ThemeToggle />
            <Link href="/login" className="hidden sm:inline-flex">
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

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-border/60">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(var(--border)_1px,transparent_1px)] [background-size:22px_22px] opacity-45"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 right-1/4 h-72 w-72 rounded-full bg-primary/10 blur-3xl"
          />

          <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-12 lg:py-24">
            <div className="space-y-6 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-background/95 px-3 py-1 text-xs font-medium text-muted-foreground shadow-xs">
                <ShieldCheck className="size-3.5 text-emerald-500" />
                PostgreSQL RLS · Composite FKs · Next.js 16
              </div>

              <h1 className="text-3xl font-semibold tracking-[-0.03em] text-foreground sm:text-5xl sm:leading-[1.08]">
                Projects, tasks, and team chat—strictly isolated per organization.
              </h1>

              <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                A multi-tenant collaboration workspace built for teams that
                require verifiable database-level tenant isolation, per-workspace
                RBAC, optimistic UI, and realtime communication.
              </p>

              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
                <Link href="/workspace" className="w-full sm:w-auto">
                  <Button size="lg" className="w-full gap-2 sm:w-auto">
                    Open Workspace
                    <ArrowRight className="size-4" />
                  </Button>
                </Link>
                <Link href="/register" className="w-full sm:w-auto">
                  <Button
                    variant="outline"
                    size="lg"
                    className="w-full bg-background sm:w-auto"
                  >
                    Create Account
                  </Button>
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="size-3.5 text-emerald-500" />
                  Zero cross-tenant leaks
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="size-3.5 text-emerald-500" />
                  Live Realtime channels
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="size-3.5 text-emerald-500" />
                  Super Admin governance
                </span>
              </div>
            </div>

            {/* Product Preview Card */}
            <div className="lg:col-span-5">
              <Card className="overflow-hidden border-border/80 bg-background/95 p-0 shadow-xl">
                <div className="flex items-center justify-between border-b border-border/70 bg-muted/30 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="flex size-6 items-center justify-center rounded-md bg-primary text-[10px] font-bold text-primary-foreground">
                      AC
                    </div>
                    <div>
                      <p className="text-xs font-semibold leading-tight">
                        Acme Engineering
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        /acme-eng · Tenant Isolated
                      </p>
                    </div>
                  </div>
                  <Badge variant="success" className="gap-1">
                    <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Live
                  </Badge>
                </div>

                <CardContent className="space-y-4 p-4">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
                      <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Active Projects
                      </p>
                      <p className="mt-1 text-xl font-semibold tabular-nums">
                        12
                      </p>
                    </div>
                    <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
                      <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Completion
                      </p>
                      <p className="mt-1 text-xl font-semibold tabular-nums">
                        84%
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                      Realtime Stream
                    </p>
                    <div className="space-y-2 rounded-lg border border-border/70 p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium">
                          RLS isolation tests passing
                        </span>
                        <Badge variant="success">Done</Badge>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium">
                          Realtime #general channel
                        </span>
                        <Badge variant="secondary">Synced</Badge>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium">
                          Cross-tenant FK guard
                        </span>
                        <Badge variant="outline">Enforced</Badge>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="max-w-2xl space-y-2">
            <Badge variant="secondary" className="gap-1">
              <Layers className="size-3" />
              Core Capabilities
            </Badge>
            <h2 className="text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
              Everything your organization needs in one isolated workspace
            </h2>
            <p className="text-sm text-muted-foreground sm:text-base">
              Designed for clarity, speed, and strict data boundaries across
              every role.
            </p>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((item) => {
              const Icon = item.icon;
              return (
                <Card
                  key={item.title}
                  className="border-border/80 bg-card/80 p-5 transition-colors hover:border-foreground/20"
                >
                  <div className="flex size-9 items-center justify-center rounded-lg border border-border/70 bg-muted/40 text-primary">
                    <Icon className="size-4" />
                  </div>
                  <h3 className="mt-3 text-sm font-semibold tracking-tight">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Security & Architecture Section */}
        <section
          id="security"
          className="border-y border-border/60 bg-muted/25 py-16 sm:py-20"
        >
          <div id="architecture" className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl space-y-2">
              <Badge variant="outline" className="gap-1 bg-background">
                <ShieldCheck className="size-3 text-emerald-500" />
                Defense in Depth
              </Badge>
              <h2 className="text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
                Built around verifiable multi-tenant security
              </h2>
              <p className="text-sm text-muted-foreground sm:text-base">
                Authorization is enforced at every layer—Edge Proxy, Server
                Components, REST APIs, and PostgreSQL Row-Level Security.
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {securityPillars.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <Card key={pillar.title} className="bg-background p-5">
                    <div className="flex size-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                      <Icon className="size-4" />
                    </div>
                    <h3 className="mt-3 text-sm font-semibold tracking-tight">
                      {pillar.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      {pillar.description}
                    </p>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* CTA Banner */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <Card className="flex flex-col items-start justify-between gap-6 border-border/80 bg-muted/30 p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="space-y-1.5">
              <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
                Ready to collaborate in your workspace?
              </h2>
              <p className="text-xs text-muted-foreground sm:text-sm">
                Create an organization in seconds or sign in to an existing
                workspace.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link href="/login">
                <Button variant="outline">Sign in</Button>
              </Link>
              <Link href="/register">
                <Button className="gap-1.5">
                  Get started
                  <ArrowRight className="size-4" />
                </Button>
              </Link>
            </div>
          </Card>
        </section>
      </main>

      {/* Enterprise Footer */}
      <footer className="border-t border-border/70 bg-muted/20">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="grid grid-cols-2 gap-8 lg:grid-cols-4">
            <div className="col-span-2 space-y-3 lg:col-span-1">
              <Link
                href="/"
                className="flex items-center gap-2.5 text-sm font-semibold tracking-tight"
              >
                <div className="flex size-7 items-center justify-center rounded-lg bg-primary text-[11px] font-bold text-primary-foreground">
                  SW
                </div>
                <span>SaaS Workspace</span>
              </Link>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Multi-tenant project, task, and realtime collaboration platform
                with database-enforced tenant isolation.
              </p>
              <div className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background px-2.5 py-1 text-[11px] text-muted-foreground">
                <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                All systems operational
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-semibold tracking-wider text-foreground uppercase">
                Product
              </p>
              <ul className="space-y-2 text-xs text-muted-foreground">
                <li>
                  <a href="#features" className="hover:text-foreground">
                    Multi-Tenant Workspaces
                  </a>
                </li>
                <li>
                  <a href="#features" className="hover:text-foreground">
                    Projects &amp; Tasks
                  </a>
                </li>
                <li>
                  <a href="#features" className="hover:text-foreground">
                    Realtime Conversations
                  </a>
                </li>
                <li>
                  <a href="#features" className="hover:text-foreground">
                    Activity &amp; Notifications
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-semibold tracking-wider text-foreground uppercase">
                Security
              </p>
              <ul className="space-y-2 text-xs text-muted-foreground">
                <li>
                  <a href="#security" className="hover:text-foreground">
                    PostgreSQL RLS
                  </a>
                </li>
                <li>
                  <a href="#security" className="hover:text-foreground">
                    Composite Foreign Keys
                  </a>
                </li>
                <li>
                  <a href="#security" className="hover:text-foreground">
                    Per-Tenant RBAC
                  </a>
                </li>
                <li>
                  <a href="#architecture" className="hover:text-foreground">
                    Super Admin Console
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-semibold tracking-wider text-foreground uppercase">
                Account
              </p>
              <ul className="space-y-2 text-xs text-muted-foreground">
                <li>
                  <Link href="/workspace" className="hover:text-foreground">
                    Open Workspace
                  </Link>
                </li>
                <li>
                  <Link href="/login" className="hover:text-foreground">
                    Sign in
                  </Link>
                </li>
                <li>
                  <Link href="/register" className="hover:text-foreground">
                    Create Account
                  </Link>
                </li>
                <li>
                  <Link
                    href="/workspace/profile"
                    className="hover:text-foreground"
                  >
                    Profile Settings
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-border/70 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center">
            <p>© 2026 SaaS Workspace. All rights reserved.</p>
            <p>Next.js 16 · TypeScript · Supabase · Tailwind CSS</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
