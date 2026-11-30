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
  Sparkles,
  Zap,
} from "lucide-react";
import { PLAN_CONFIG } from "@/lib/billing/plans";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { BrandLogo } from "@/components/shared/brand-logo";
import { InteractiveHeroPreview } from "@/components/landing/interactive-hero-preview";
import { Marquee } from "@/components/landing/marquee";
import { Reveal } from "@/components/landing/reveal";
import { SecurityFlowSimulator } from "@/components/landing/security-flow-simulator";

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

const marqueeItems = [
  { icon: Database, label: "PostgreSQL RLS" },
  { icon: ShieldCheck, label: "Composite Foreign Keys" },
  { icon: Lock, label: "Server-Verified JWT" },
  { icon: MessageSquare, label: "Supabase Realtime Chat" },
  { icon: Zap, label: "Next.js 16 Turbopack" },
  { icon: Building2, label: "Per-Tenant RBAC" },
  { icon: Activity, label: "Live Audit Trail" },
  { icon: CheckSquare, label: "Optimistic Task Sync" },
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
            <BrandLogo size={28} />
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
            <a
              href="#pricing"
              className="transition-colors hover:text-foreground"
            >
              Pricing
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
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(var(--border)_1px,transparent_1px)] [background-size:22px_22px] opacity-70 dark:opacity-45"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 right-1/4 h-72 w-72 rounded-full bg-primary/12 blur-3xl animate-float-slow"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 left-1/5 h-64 w-64 rounded-full bg-primary/8 blur-3xl animate-float-slow"
            style={{ animationDelay: "3s" }}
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
                  <Button
                    size="lg"
                    className="group relative w-full gap-2 overflow-hidden sm:w-auto"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-white/20 opacity-0 transition-opacity group-hover:opacity-100 animate-shimmer-sweep"
                    />
                    Open Workspace
                    <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Button>
                </Link>
                <Link href="/register" className="w-full sm:w-auto">
                  <Button
                    variant="outline"
                    size="lg"
                    className="w-full bg-background transition-colors hover:border-primary/40 sm:w-auto"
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

            {/* Interactive Product Preview Card */}
            <div className="lg:col-span-5">
              <InteractiveHeroPreview />
            </div>
          </div>
        </section>

        {/* Architecture & Capabilities Marquee */}
        <section
          aria-label="Platform capabilities"
          className="border-b border-border/60 bg-muted/20 py-3.5 sm:py-4"
        >
          <div className="mx-auto max-w-6xl sm:px-6">
            <Marquee durationSeconds={20}>
              {marqueeItems.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-border/80 bg-background/95 px-3 py-1 text-[11px] font-medium text-foreground shadow-xs transition-colors hover:border-primary/40 sm:px-3.5 sm:py-1.5 sm:text-xs"
                  >
                    <Icon className="size-3.5 shrink-0 text-primary" />
                    <span>{item.label}</span>
                  </div>
                );
              })}
            </Marquee>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <Reveal>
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
          </Reveal>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((item, idx) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.title} delayMs={idx * 65}>
                  <Card className="group h-full border-border/80 bg-card/80 p-5 transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-md">
                    <div className="flex size-9 items-center justify-center rounded-lg border border-border/70 bg-muted/40 text-primary transition-transform duration-300 group-hover:scale-105 group-hover:bg-primary/10">
                      <Icon className="size-4" />
                    </div>
                    <h3 className="mt-3 text-sm font-semibold tracking-tight">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>
                  </Card>
                </Reveal>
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
            <Reveal>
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
            </Reveal>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {securityPillars.map((pillar, idx) => {
                const Icon = pillar.icon;
                return (
                  <Reveal key={pillar.title} delayMs={idx * 80}>
                    <Card className="group h-full bg-background p-5 transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-md">
                      <div className="flex size-9 items-center justify-center rounded-lg bg-accent text-accent-foreground transition-transform duration-300 group-hover:scale-105">
                        <Icon className="size-4" />
                      </div>
                      <h3 className="mt-3 text-sm font-semibold tracking-tight">
                        {pillar.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                        {pillar.description}
                      </p>
                    </Card>
                  </Reveal>
                );
              })}
            </div>

            <Reveal delayMs={160}>
              <SecurityFlowSimulator />
            </Reveal>
          </div>
        </section>

        {/* Pricing Section */}
        <section id="pricing" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <Reveal>
            <div className="max-w-2xl space-y-2">
              <Badge variant="secondary" className="gap-1">
                <Sparkles className="size-3" />
                Simple Per-Organization Pricing
              </Badge>
              <h2 className="text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
                Start free, upgrade your workspace when your team grows
              </h2>
              <p className="text-sm text-muted-foreground sm:text-base">
                Subscriptions apply per organization. Admins can upgrade anytime
                from Workspace Settings via GCash, Maya, or bank QRPh transfer.
              </p>
            </div>
          </Reveal>

          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {(["free", "pro"] as const).map((tier, idx) => {
              const plan = PLAN_CONFIG[tier];
              const isPro = tier === "pro";
              return (
                <Reveal key={plan.id} delayMs={idx * 80}>
                  <Card
                    className={`flex h-full flex-col justify-between p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-md ${
                      isPro
                        ? "border-primary/50 bg-accent/25 shadow-sm"
                        : "border-border/80 bg-card/80"
                    }`}
                  >
                    <div className="space-y-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-lg font-semibold tracking-tight">
                            {plan.label}
                          </h3>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {isPro
                              ? "For growing teams needing unlimited scale"
                              : "Everything needed to launch and test a workspace"}
                          </p>
                        </div>
                        <Badge variant={isPro ? "default" : "secondary"}>
                          {isPro ? "Recommended" : "Starter"}
                        </Badge>
                      </div>

                      <div className="flex items-baseline gap-1.5 border-y border-border/60 py-4">
                        <span className="text-3xl font-bold tracking-tight tabular-nums">
                          {isPro ? "₱999" : "₱0"}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          / month per organization
                        </span>
                      </div>

                      <ul className="space-y-2.5 text-xs text-muted-foreground sm:text-sm">
                        {plan.features.map((feature) => (
                          <li key={feature} className="flex items-start gap-2">
                            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
                            <span>{feature}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-6 pt-2">
                      <Link href="/register" className="block">
                        <Button
                          variant={isPro ? "default" : "outline"}
                          className="w-full gap-1.5"
                        >
                          {isPro ? "Start Free & Upgrade in Settings" : "Get Started Free"}
                          <ArrowRight className="size-3.5" />
                        </Button>
                      </Link>
                    </div>
                  </Card>
                </Reveal>
              );
            })}
          </div>
        </section>

        {/* CTA Banner */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <Reveal>
            <Card className="flex flex-col items-start justify-between gap-6 border-border/80 bg-muted/30 p-6 transition-colors hover:border-primary/30 sm:flex-row sm:items-center sm:p-8">
            <div className="space-y-1.5">
              <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
                Ready to collaborate in your workspace?
              </h2>
              <p className="text-xs text-muted-foreground sm:text-sm">
                Create an organization in seconds or sign in to an existing
                workspace.
              </p>
            </div>
            <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:shrink-0 sm:flex-row sm:flex-wrap sm:items-center">
              <Link href="/login" className="w-full sm:w-auto">
                <Button variant="outline" className="w-full sm:w-auto">
                  Sign in
                </Button>
              </Link>
              <Link href="/register" className="w-full sm:w-auto">
                <Button className="w-full gap-1.5 sm:w-auto">
                  Get started
                  <ArrowRight className="size-4" />
                </Button>
              </Link>
            </div>
          </Card>
          </Reveal>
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
                <BrandLogo size={28} />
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
