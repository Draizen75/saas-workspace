"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronsUpDown,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  Shield,
  Users,
  X,
} from "lucide-react";
import { cn } from "cn";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { NotificationBell } from "@/components/layout/notification-bell";
import type { OrganizationRole, Tenant } from "@/types/database";

interface WorkspaceShellProps {
  tenant: Tenant;
  role: OrganizationRole;
  userId: string;
  userEmail: string;
  isSuperAdmin: boolean;
  children: React.ReactNode;
}

function getInitials(value: string): string {
  const parts = value.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return value.slice(0, 2).toUpperCase();
}

export function WorkspaceShell({
  tenant,
  role,
  userId,
  userEmail,
  isSuperAdmin,
  children,
}: WorkspaceShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const base = `/workspace/${tenant.id}`;
  const isFullBleed = pathname.startsWith(`${base}/conversations`);
  const navItems = [
    { href: base, label: "Overview", icon: LayoutDashboard, exact: true },
    { href: `${base}/projects`, label: "Projects", icon: FolderKanban },
    { href: `${base}/members`, label: "Members", icon: Users },
    { href: `${base}/conversations`, label: "Conversations", icon: MessageSquare },
    { href: `${base}/settings`, label: "Settings", icon: Settings },
  ];

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between px-3 py-4">
      <div className="space-y-5">
        <Link
          href="/workspace"
          className="group flex items-center justify-between gap-2 rounded-lg border border-border/80 bg-background px-2.5 py-2 shadow-[0_1px_2px_0_rgb(0_0_0_/_0.03)] transition-colors hover:border-foreground/25"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-[11px] font-semibold text-primary-foreground">
              {getInitials(tenant.name)}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm leading-tight font-semibold">
                {tenant.name}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                /{tenant.slug}
              </p>
            </div>
          </div>
          <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />
        </Link>

        {tenant.status === "suspended" && (
          <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-2.5 py-2 text-[11px] font-medium text-rose-700 dark:text-rose-400">
            Workspace suspended (read-only)
          </div>
        )}

        <div className="space-y-1">
          <p className="px-2.5 pb-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
            Workspace
          </p>
          <nav className="space-y-0.5">
            {navItems.map((item) => {
              const active = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-all",
                    active
                      ? "border border-primary/25 bg-accent text-accent-foreground shadow-[0_1px_2px_0_rgb(0_0_0_/_0.04)]"
                      : "border border-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {isSuperAdmin && (
          <div className="space-y-1 border-t border-border/60 pt-4">
            <p className="px-2.5 pb-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
              Platform
            </p>
            <Link
              href="/platform"
              className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
            >
              <Shield className="size-4 shrink-0" />
              Super Admin Console
            </Link>
          </div>
        )}
      </div>

      <div className="space-y-1 border-t border-border/60 pt-3">
        <Link
          href="/workspace/profile"
          className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/60"
        >
          <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-[10px] font-semibold text-secondary-foreground">
            {getInitials(userEmail || "U")}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-foreground">
              {userEmail}
            </p>
            <p className="text-[10px] text-muted-foreground capitalize">
              {role} role
            </p>
          </div>
        </Link>
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start gap-2.5 px-2.5 text-xs text-muted-foreground hover:text-foreground"
          onClick={handleSignOut}
        >
          <LogOut className="size-3.5" />
          Sign out
        </Button>
      </div>
    </div>
  );

  return (
    <div
      className={cn(
        "flex bg-muted/25 text-foreground",
        isFullBleed ? "h-dvh overflow-hidden" : "min-h-screen"
      )}
    >
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-border/70 bg-muted/30 md:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 w-64 border-r bg-background">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
              className="absolute top-3 right-3 text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </Button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col bg-background">
        <header className="sticky top-0 z-20 flex h-12 items-center justify-between border-b border-border/70 bg-background/95 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex items-center gap-2 min-w-0">
            <Button
              variant="ghost"
              size="icon-sm"
              className="md:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="size-4" />
            </Button>
            <span className="truncate text-xs font-medium text-muted-foreground">
              {tenant.name}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <NotificationBell tenantId={tenant.id} userId={userId} />
            <ThemeToggle />
            {tenant.status === "suspended" && (
              <Badge variant="destructive">
                <span className="size-1.5 rounded-full bg-rose-500" />
                {tenant.status}
              </Badge>
            )}
            <Badge variant={role === "admin" ? "default" : "secondary"}>
              {role}
            </Badge>
          </div>
        </header>

        <main
          className={cn(
            isFullBleed
              ? "flex min-h-0 flex-1 flex-col overflow-hidden"
              : "mx-auto w-full max-w-5xl flex-1 p-4 sm:p-6 lg:p-8"
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
