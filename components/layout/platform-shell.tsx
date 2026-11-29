"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  LayoutDashboard,
  LogOut,
  Menu,
  Shield,
  Users,
  X,
} from "lucide-react";
import { cn } from "cn";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/shared/theme-toggle";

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

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between px-3 py-4">
      <div className="space-y-5">
        <div className="flex items-center gap-2.5 rounded-lg border border-border/80 bg-background px-2.5 py-2 shadow-[0_1px_2px_0_rgb(0_0_0_/_0.03)]">
          <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Shield className="size-3.5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm leading-tight font-semibold">
              Platform Console
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              SaaS Workspace
            </p>
          </div>
        </div>

        <div className="space-y-1">
          <p className="px-2.5 pb-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
            Control Plane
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

        {hasWorkspaces && (
          <div className="border-t border-border/60 pt-4">
            <Link
              href="/workspace"
              className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
            >
              <ArrowLeft className="size-4 shrink-0" />
              Workspaces
            </Link>
          </div>
        )}
      </div>

      <div className="space-y-1 border-t border-border/60 pt-3">
        <Link
          href="/workspace/profile"
          className="block rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/60"
        >
          <p className="truncate text-xs font-medium text-foreground">
            {userEmail}
          </p>
          <p className="text-[10px] text-muted-foreground">
            Profile &amp; settings
          </p>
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
    <div className="flex min-h-screen bg-muted/25 text-foreground">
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
          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="ghost"
              size="icon-sm"
              className="md:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="size-4" />
            </Button>
            <span className="text-xs font-medium text-muted-foreground">
              Platform Administration
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <Badge>super_admin</Badge>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
