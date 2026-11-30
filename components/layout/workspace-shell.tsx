"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  Check,
  ChevronsUpDown,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Settings,
  Shield,
  Sparkles,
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
import { getTenantPlan } from "@/lib/billing/plans";
import type { OrganizationRole, Tenant, TenantStatus } from "@/types/database";

export interface WorkspaceSwitcherItem {
  id: string;
  name: string;
  slug: string;
  status: TenantStatus;
  role: OrganizationRole;
}

interface WorkspaceShellProps {
  tenant: Tenant;
  role: OrganizationRole;
  workspaces?: WorkspaceSwitcherItem[];
  userId: string;
  userEmail: string;
  isSuperAdmin: boolean;
  children: React.ReactNode;
}

export function WorkspaceShell({
  tenant,
  role,
  workspaces,
  userId,
  userEmail,
  isSuperAdmin,
  children,
}: WorkspaceShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const switcherRef = useRef<HTMLDivElement>(null);

  const orgList: WorkspaceSwitcherItem[] =
    workspaces && workspaces.length > 0
      ? workspaces
      : [
          {
            id: tenant.id,
            name: tenant.name,
            slug: tenant.slug,
            status: tenant.status,
            role,
          },
        ];

  const base = `/workspace/${tenant.id}`;
  const isOnConversations = pathname.startsWith(`${base}/conversations`);
  const isFullBleed = isOnConversations;
  const effectiveUnreadMessages = isOnConversations ? 0 : unreadMessagesCount;
  const chatLastSeenKey = `saas-workspace-chat-last-seen:${userId}:${tenant.id}`;

  useEffect(() => {
    if (isOnConversations) {
      try {
        localStorage.setItem(chatLastSeenKey, new Date().toISOString());
      } catch {
        // Ignore storage errors
      }
      return;
    }

    let active = true;
    const supabase = createClient();

    async function loadUnreadCount() {
      let lastSeenAt: string | null = null;
      try {
        lastSeenAt = localStorage.getItem(chatLastSeenKey);
        if (!lastSeenAt) {
          lastSeenAt = new Date().toISOString();
          localStorage.setItem(chatLastSeenKey, lastSeenAt);
        }
      } catch {
        lastSeenAt = new Date().toISOString();
      }

      const { count, error } = await supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenant.id)
        .neq("sender_id", userId)
        .gt("created_at", lastSeenAt);

      if (!active || error) return;
      setUnreadMessagesCount(count ?? 0);
    }

    void loadUnreadCount();

    return () => {
      active = false;
    };
  }, [chatLastSeenKey, isOnConversations, tenant.id, userId]);

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function connect() {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!active) return;
      if (session?.access_token) {
        await supabase.realtime.setAuth(session.access_token);
      }
      if (!active) return;

      channel = supabase
        .channel(`workspace-unread-chat:${tenant.id}:${userId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "messages",
            filter: `tenant_id=eq.${tenant.id}`,
          },
          (payload) => {
            const incoming = payload.new as {
              sender_id?: string;
              created_at?: string;
            };
            if (incoming.sender_id === userId) return;

            if (isOnConversations) {
              try {
                localStorage.setItem(
                  chatLastSeenKey,
                  incoming.created_at ?? new Date().toISOString()
                );
              } catch {
                // Ignore storage errors
              }
              return;
            }

            setUnreadMessagesCount((prev) => prev + 1);
          }
        )
        .subscribe();
    }

    void connect();

    return () => {
      active = false;
      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [chatLastSeenKey, isOnConversations, tenant.id, userId]);
  const navItems = [
    { href: base, label: "Overview", icon: LayoutDashboard, exact: true },
    { href: `${base}/projects`, label: "Projects", icon: FolderKanban },
    { href: `${base}/members`, label: "Members", icon: Users },
    { href: `${base}/conversations`, label: "Conversations", icon: MessageSquare },
    { href: `${base}/settings`, label: "Settings", icon: Settings },
  ];

  useEffect(() => {
    if (!switcherOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (
        switcherRef.current &&
        !switcherRef.current.contains(e.target as Node)
      ) {
        setSwitcherOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setSwitcherOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [switcherOpen]);

  function getTargetHref(targetTenantId: string) {
    const subPath = pathname.slice(base.length);
    const preservedTabs = [
      "",
      "/projects",
      "/members",
      "/conversations",
      "/settings",
      "/activity",
      "/notifications",
    ];
    if (preservedTabs.includes(subPath)) {
      return `/workspace/${targetTenantId}${subPath}`;
    }
    if (subPath.startsWith("/projects/")) {
      return `/workspace/${targetTenantId}/projects`;
    }
    return `/workspace/${targetTenantId}`;
  }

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
          {/* Organization Switcher Dropdown */}
          <div ref={switcherRef} className="relative">
            <button
              type="button"
              onClick={() => setSwitcherOpen((prev) => !prev)}
              aria-expanded={switcherOpen}
              aria-haspopup="listbox"
              title={collapsed ? `${tenant.name} (Switch organization)` : undefined}
              className={cn(
                "group flex w-full cursor-pointer items-center rounded-lg border border-border/80 bg-background py-2 text-left shadow-[0_1px_2px_0_rgb(0_0_0_/_0.03)] transition-colors hover:border-foreground/25",
                collapsed ? "justify-center px-1.5" : "justify-between gap-2 px-2.5",
                switcherOpen && "border-primary/40 ring-2 ring-primary/15"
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
            </button>

            {switcherOpen && (
              <div
                role="listbox"
                aria-label="Switch organization"
                className={cn(
                  "z-50 rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-xl",
                  collapsed
                    ? "fixed top-14 left-16 ml-2 w-60"
                    : "absolute top-full right-0 left-0 mt-1.5"
                )}
              >
                <p className="px-2 py-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                  Organizations ({orgList.length})
                </p>
                <div className="max-h-56 space-y-0.5 overflow-y-auto">
                  {orgList.map((org) => {
                    const isCurrent = org.id === tenant.id;
                    return (
                      <button
                        key={org.id}
                        type="button"
                        role="option"
                        aria-selected={isCurrent}
                        onClick={() => {
                          setSwitcherOpen(false);
                          setMobileOpen(false);
                          if (!isCurrent) {
                            router.push(getTargetHref(org.id));
                          }
                        }}
                        className={cn(
                          "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors",
                          isCurrent
                            ? "bg-accent text-accent-foreground"
                            : "hover:bg-muted/70"
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={cn(
                              "flex size-6 shrink-0 items-center justify-center rounded-md text-[10px] font-semibold",
                              isCurrent
                                ? "bg-primary text-primary-foreground"
                                : "bg-muted text-foreground"
                            )}
                          >
                            {getInitials(org.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium leading-tight">
                              {org.name}
                            </p>
                            <p className="truncate text-[10px] text-muted-foreground">
                              /{org.slug} · {org.role}
                            </p>
                          </div>
                        </div>
                        {isCurrent && (
                          <Check className="size-3.5 shrink-0 text-primary" />
                        )}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-1 border-t border-border/70 pt-1">
                  <Link
                    href="/workspace"
                    onClick={() => {
                      setSwitcherOpen(false);
                      setMobileOpen(false);
                    }}
                    className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground"
                  >
                    <Building2 className="size-3.5 shrink-0" />
                    <span>All workspaces</span>
                  </Link>
                </div>
              </div>
            )}
          </div>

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
                const isConversationsNav = item.href === `${base}/conversations`;
                const badgeCount = isConversationsNav
                  ? effectiveUnreadMessages
                  : 0;
                const badgeLabel = badgeCount > 99 ? "99+" : String(badgeCount);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => {
                      setMobileOpen(false);
                      if (isConversationsNav) {
                        setUnreadMessagesCount(0);
                        try {
                          localStorage.setItem(
                            chatLastSeenKey,
                            new Date().toISOString()
                          );
                        } catch {
                          // Ignore storage errors
                        }
                      }
                    }}
                    title={
                      collapsed
                        ? badgeCount > 0
                          ? `${item.label} (${badgeLabel} new)`
                          : item.label
                        : undefined
                    }
                    aria-label={
                      collapsed
                        ? badgeCount > 0
                          ? `${item.label} (${badgeLabel} new messages)`
                          : item.label
                        : undefined
                    }
                    className={cn(
                      "flex items-center rounded-lg py-1.5 text-[13px] font-medium transition-all",
                      collapsed ? "justify-center px-0" : "gap-2.5 px-2.5",
                      active
                        ? "border border-primary/25 bg-accent text-accent-foreground shadow-[0_1px_2px_0_rgb(0_0_0_/_0.04)]"
                        : "border border-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                    )}
                  >
                    <span className="relative flex shrink-0 items-center justify-center">
                      <Icon className="size-4 shrink-0" />
                      {collapsed && badgeCount > 0 && (
                        <span className="absolute -top-1.5 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold leading-none text-primary-foreground tabular-nums">
                          {badgeCount > 9 ? "9+" : badgeCount}
                        </span>
                      )}
                    </span>
                    {!collapsed && (
                      <>
                        <span className="min-w-0 flex-1 truncate">
                          {item.label}
                        </span>
                        {badgeCount > 0 && (
                          <span className="ml-auto flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-semibold leading-none text-primary-foreground tabular-nums">
                            {badgeLabel}
                          </span>
                        )}
                      </>
                    )}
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
          {getTenantPlan(tenant) === "pro" && (
            <Badge
              variant="default"
              className="hidden gap-1 sm:inline-flex"
            >
              <Sparkles className="size-3" />
              Pro
            </Badge>
          )}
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
