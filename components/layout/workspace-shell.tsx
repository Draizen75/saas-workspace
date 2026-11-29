"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronsUpDown,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Settings,
  Shield,
  Users,
} from "lucide-react";
import { cn } from "cn";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { NotificationBell } from "@/components/layout/notification-bell";
import { ResponsiveSidebarShell } from "@/components/layout/responsive-sidebar";
import { getInitials } from "@/lib/utils/format";
import type { OrganizationRole, Tenant } from "@/types/database";

interface WorkspaceShellProps {
  tenant: Tenant;
  role: OrganizationRole;
  userId: string;
  userEmail: string;
  isSuperAdmin: boolean;
  children: React.ReactNode;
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

  function renderSidebar(collapsed: boolean) {
    return (
      <div
        className={cn(
          "flex h-full flex-col justify-between py-4",
          collapsed ? "px-2" : "px-3"
        )}
      >
        <div className="space-y-5">
          <Link
            href="/workspace"
            onClick={() => setMobileOpen(false)}
            title={collapsed ? `${tenant.name} (Switch workspace)` : undefined}
            className={cn(
              "group flex items-center rounded-lg border border-border/80 bg-background py-2 shadow-[0_1px_2px_0_rgb(0_0_0_/_0.03)] transition-colors hover:border-foreground/25",
              collapsed ? "justify-center px-1.5" : "justify-between gap-2 px-2.5"
            )}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-[11px] font-semibold text-primary-foreground">
                {getInitials(tenant.name)}
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <p className="truncate text-sm leading-tight font-semibold">
                    {tenant.name}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    /{tenant.slug}
                  </p>
                </div>
              )}
            </div>
            {!collapsed && (
              <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />
            )}
          </Link>

          {!collapsed && tenant.status === "suspended" && (
            <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-2.5 py-2 text-[11px] font-medium text-rose-700 dark:text-rose-400">
              Workspace suspended (read-only)
            </div>
          )}

          <div className="space-y-1">
            {!collapsed && (
              <p className="px-2.5 pb-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                Workspace
              </p>
            )}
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
                    title={collapsed ? item.label : undefined}
                    aria-label={collapsed ? item.label : undefined}
                    className={cn(
                      "flex items-center rounded-lg py-1.5 text-[13px] font-medium transition-all",
                      collapsed ? "justify-center px-0" : "gap-2.5 px-2.5",
                      active
                        ? "border border-primary/25 bg-accent text-accent-foreground shadow-[0_1px_2px_0_rgb(0_0_0_/_0.04)]"
                        : "border border-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                    )}
                  >
                    <Icon className="size-4 shrink-0" />
                    {!collapsed && <span>{item.label}</span>}
                  </Link>
                );
              })}
            </nav>
          </div>

          {isSuperAdmin && (
            <div className="space-y-1 border-t border-border/60 pt-4">
              {!collapsed && (
                <p className="px-2.5 pb-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                  Platform
                </p>
              )}
              <Link
                href="/platform"
                onClick={() => setMobileOpen(false)}
                title={collapsed ? "Super Admin Console" : undefined}
                aria-label={collapsed ? "Super Admin Console" : undefined}
                className={cn(
                  "flex items-center rounded-lg py-1.5 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground",
                  collapsed ? "justify-center px-0" : "gap-2.5 px-2.5"
                )}
              >
                <Shield className="size-4 shrink-0" />
                {!collapsed && <span>Super Admin Console</span>}
              </Link>
            </div>
          )}
        </div>

        <div className="space-y-1 border-t border-border/60 pt-3">
          <Link
            href="/workspace/profile"
            onClick={() => setMobileOpen(false)}
            title={collapsed ? `${userEmail} (${role})` : undefined}
            className={cn(
              "flex items-center rounded-lg py-1.5 transition-colors hover:bg-muted/60",
              collapsed ? "justify-center px-0" : "gap-2.5 px-2"
            )}
          >
            <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-[10px] font-semibold text-secondary-foreground">
              {getInitials(userEmail || "U")}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-foreground">
                  {userEmail}
                </p>
                <p className="text-[10px] text-muted-foreground capitalize">
                  {role} role
                </p>
              </div>
            )}
          </Link>
          <Button
            variant="ghost"
            size="sm"
            title={collapsed ? "Sign out" : undefined}
            aria-label={collapsed ? "Sign out" : undefined}
            className={cn(
              "w-full text-xs text-muted-foreground hover:text-foreground",
              collapsed ? "justify-center px-0" : "justify-start gap-2.5 px-2.5"
            )}
            onClick={handleSignOut}
          >
            <LogOut className="size-3.5 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <ResponsiveSidebarShell
      headerTitle={tenant.name}
      isFullBleed={isFullBleed}
      mobileOpen={mobileOpen}
      onMobileOpenChange={setMobileOpen}
      renderSidebar={renderSidebar}
      headerRight={
        <>
          <NotificationBell tenantId={tenant.id} userId={userId} />
          <ThemeToggle />
          {tenant.status === "suspended" && (
            <Badge variant="destructive" className="hidden sm:inline-flex">
              <span className="size-1.5 rounded-full bg-rose-500" />
              {tenant.status}
            </Badge>
          )}
          <Badge variant={role === "admin" ? "default" : "secondary"}>
            {role}
          </Badge>
        </>
      }
    >
      {children}
    </ResponsiveSidebarShell>
  );
}
