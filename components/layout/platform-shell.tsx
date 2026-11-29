"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  LayoutDashboard,
  LogOut,
  Shield,
  Users,
} from "lucide-react";
import { cn } from "cn";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { ResponsiveSidebarShell } from "@/components/layout/responsive-sidebar";
import { getInitials } from "@/lib/utils/format";

export function PlatformShell({
  userEmail,
  hasWorkspaces = false,
  children,
}: {
  userEmail: string;
  hasWorkspaces?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { href: "/platform", label: "Overview", icon: LayoutDashboard, exact: true },
    { href: "/platform/tenants", label: "Tenants", icon: Building2 },
    { href: "/platform/users", label: "Users", icon: Users },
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
          <div
            title={collapsed ? "Platform Console" : undefined}
            className={cn(
              "flex items-center rounded-lg border border-border/80 bg-background py-2 shadow-[0_1px_2px_0_rgb(0_0_0_/_0.03)]",
              collapsed ? "justify-center px-1.5" : "gap-2.5 px-2.5"
            )}
          >
            <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Shield className="size-3.5" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm leading-tight font-semibold">
                  Platform Console
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  SaaS Workspace
                </p>
              </div>
            )}
          </div>

          <div className="space-y-1">
            {!collapsed && (
              <p className="px-2.5 pb-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                Control Plane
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

          {hasWorkspaces && (
            <div className="border-t border-border/60 pt-4">
              <Link
                href="/workspace"
                onClick={() => setMobileOpen(false)}
                title={collapsed ? "Workspaces" : undefined}
                aria-label={collapsed ? "Workspaces" : undefined}
                className={cn(
                  "flex items-center rounded-lg py-1.5 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground",
                  collapsed ? "justify-center px-0" : "gap-2.5 px-2.5"
                )}
              >
                <ArrowLeft className="size-4 shrink-0" />
                {!collapsed && <span>Workspaces</span>}
              </Link>
            </div>
          )}
        </div>

        <div className="space-y-1 border-t border-border/60 pt-3">
          <Link
            href="/workspace/profile"
            onClick={() => setMobileOpen(false)}
            title={collapsed ? `${userEmail} (Profile & settings)` : undefined}
            className={cn(
              "flex items-center rounded-lg py-1.5 transition-colors hover:bg-muted/60",
              collapsed ? "justify-center px-0" : "gap-2.5 px-2"
            )}
          >
            <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-[10px] font-semibold text-secondary-foreground">
              {getInitials(userEmail || "S")}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-foreground">
                  {userEmail}
                </p>
                <p className="text-[10px] text-muted-foreground">
                  Profile &amp; settings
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
      headerTitle="Platform Administration"
      mobileOpen={mobileOpen}
      onMobileOpenChange={setMobileOpen}
      renderSidebar={renderSidebar}
      headerRight={
        <>
          <ThemeToggle />
          <Badge>super_admin</Badge>
        </>
      }
    >
      {children}
    </ResponsiveSidebarShell>
  );
}
