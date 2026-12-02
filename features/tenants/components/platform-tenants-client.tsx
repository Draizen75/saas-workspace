"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpDown,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  MoreVertical,
  PauseCircle,
  PlayCircle,
  RotateCcw,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { SearchInput } from "@/components/shared/search-input";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { StatCard } from "@/components/shared/stat-card";
import { useToast } from "@/components/shared/toast-provider";
import { getTenantPlan } from "@/lib/billing/plans";
import { formatRelativeTime, getInitials } from "@/lib/utils/format";
import { cn } from "@/lib/utils";
import type { PlatformTenantItem } from "@/features/tenants/lib/platform-data";
import type { SubscriptionPlan, Tenant, TenantStatus } from "@/types/database";

type SortOption = "newest" | "oldest" | "name" | "members";

const SORT_LABELS: Record<SortOption, string> = {
  newest: "Newest first",
  oldest: "Oldest first",
  name: "Name (A–Z)",
  members: "Most members",
};

function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function PlatformTenantsClient({
  initialTenants,
}: {
  initialTenants: PlatformTenantItem[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [tenants, setTenants] = useState<PlatformTenantItem[]>(initialTenants);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | TenantStatus>("all");
  const [planFilter, setPlanFilter] = useState<"all" | SubscriptionPlan>("all");
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [page, setPage] = useState(1);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PlatformTenantItem | null>(
    null
  );
  const [deleteLoading, setDeleteLoading] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const pageSize = 10;
  const [target, setTarget] = useState<{
    tenant: PlatformTenantItem;
    nextStatus: TenantStatus;
  } | null>(null);

  useEffect(() => {
    if (!openMenuId) return;

    function handlePointerDown(e: MouseEvent) {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setOpenMenuId(null);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpenMenuId(null);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [openMenuId]);

  const stats = useMemo(() => {
    let active = 0;
    let suspended = 0;
    let pro = 0;
    let totalMembers = 0;

    for (const t of tenants) {
      if (t.status === "active") active += 1;
      else suspended += 1;
      if (getTenantPlan(t) === "pro") pro += 1;
      totalMembers += t.memberCount;
    }

    return {
      total: tenants.length,
      active,
      suspended,
      pro,
      free: tenants.length - pro,
      totalMembers,
    };
  }, [tenants]);

  const filteredTenants = useMemo(() => {
    const q = query.trim().toLowerCase();

    const filtered = tenants.filter((t) => {
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      const tenantPlan: SubscriptionPlan = getTenantPlan(t);
      if (planFilter !== "all" && tenantPlan !== planFilter) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q)
      );
    });

    return filtered.sort((a, b) => {
      switch (sortBy) {
        case "oldest":
          return (
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
          );
        case "name":
          return a.name.localeCompare(b.name);
        case "members":
          return b.memberCount - a.memberCount;
        case "newest":
        default:
          return (
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          );
      }
    });
  }, [tenants, query, statusFilter, planFilter, sortBy]);

  const hasActiveFilters =
    query.trim().length > 0 || statusFilter !== "all" || planFilter !== "all";

  const totalPages = Math.max(1, Math.ceil(filteredTenants.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedTenants = filteredTenants.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  function resetFilters() {
    setQuery("");
    setStatusFilter("all");
    setPlanFilter("all");
    setPage(1);
  }

  async function handleCopyId(id: string) {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
      toast.success("Tenant ID copied", id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      toast.error("Copy failed", "Could not copy tenant ID to clipboard.");
    }
  }

  async function handleConfirmStatus() {
    if (!target) return;
    const { tenant: targetTenant, nextStatus } = target;
    const previousTenants = tenants;

    setTarget(null);
    setTenants((prev) =>
      prev.map((t) =>
        t.id === targetTenant.id ? { ...t, status: nextStatus } : t
      )
    );

    try {
      const res = await fetch(`/api/platform/tenants/${targetTenant.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      const payload = await res.json();
      if (!res.ok) {
        const msg = payload?.error?.message ?? "Failed to update tenant status";
        setTenants(previousTenants);
        toast.error("Could not update tenant", msg);
        return;
      }

      toast.success(
        nextStatus === "suspended"
          ? "Organization suspended"
          : "Organization activated",
        targetTenant.name
      );

      setTenants((prev) =>
        prev.map((t) =>
          t.id === targetTenant.id
            ? { ...(payload.data as Tenant), memberCount: t.memberCount }
            : t
        )
      );
      router.refresh();
    } catch {
      setTenants(previousTenants);
      toast.error("Network error", "Could not update tenant status.");
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    const targetTenant = deleteTarget;
    setDeleteLoading(true);

    try {
      const res = await fetch(`/api/platform/tenants/${targetTenant.id}`, {
        method: "DELETE",
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(
          "Could not delete organization",
          payload?.error?.message ?? "Failed to delete tenant"
        );
        return;
      }

      setTenants((prev) => prev.filter((t) => t.id !== targetTenant.id));
      setDeleteTarget(null);
      toast.success("Organization deleted", targetTenant.name);
      router.refresh();
    } catch {
      toast.error("Network error", "Could not delete organization.");
    } finally {
      setDeleteLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">Tenants</h1>
        <p className="text-sm text-muted-foreground">
          Search, inspect member counts, and manage organization status across
          the platform.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Total Tenants"
          value={stats.total}
          sub={`${stats.totalMembers} total ${stats.totalMembers === 1 ? "membership" : "memberships"
            }`}
          icon={Building2}
        />
        <StatCard
          label="Active"
          value={stats.active}
          sub={
            stats.total > 0
              ? `${Math.round((stats.active / stats.total) * 100)}% operational`
              : "No organizations"
          }
          icon={CheckCircle2}
          iconClassName="text-emerald-600 dark:text-emerald-400"
        />
        <StatCard
          label="Suspended"
          value={stats.suspended}
          sub={stats.suspended === 0 ? "All clear" : "Write access blocked"}
          icon={PauseCircle}
          iconClassName={
            stats.suspended > 0
              ? "text-rose-600 dark:text-rose-400"
              : "text-muted-foreground"
          }
        />
        <StatCard
          label="Pro Plans"
          value={stats.pro}
          sub={`${stats.free} Free tier`}
          icon={Sparkles}
          iconClassName="text-primary"
        />
      </div>

        <Card className="gap-0 overflow-visible p-0">
          <div className="space-y-3 border-b border-border/70 px-4 py-4 sm:px-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  Registered Tenants
                </span>
                <Badge variant="secondary" className="tabular-nums">
                  {hasActiveFilters
                    ? `${filteredTenants.length} of ${stats.total}`
                    : stats.total}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {hasActiveFilters && (
                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    onClick={resetFilters}
                    className="gap-1 text-muted-foreground"
                  >
                    <RotateCcw className="size-3" />
                    Reset
                  </Button>
                )}
                <div className="flex items-center gap-1.5">
                  <ArrowUpDown className="size-3.5 text-muted-foreground" />
                  <Select
                    value={sortBy}
                    onValueChange={(val) => {
                      if (val) {
                        setSortBy(val as SortOption);
                        setPage(1);
                      }
                    }}
                  >
                    <SelectTrigger
                      aria-label="Sort tenants"
                      className="h-7 w-36 rounded-md px-2.5 text-xs font-medium"
                    >
                      <SelectValue>{SORT_LABELS[sortBy]}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="newest" className="text-xs">
                        Newest first
                      </SelectItem>
                      <SelectItem value="oldest" className="text-xs">
                        Oldest first
                      </SelectItem>
                      <SelectItem value="name" className="text-xs">
                        Name (A–Z)
                      </SelectItem>
                      <SelectItem value="members" className="text-xs">
                        Most members
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative w-full lg:max-w-xs">
                <SearchInput
                  value={query}
                  onChange={(val) => {
                    setQuery(val);
                    setPage(1);
                  }}
                  placeholder="Search name, slug, or ID..."
                  className="w-full"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setPage(1);
                    }}
                    aria-label="Clear search"
                    className="absolute top-2.5 right-2.5 rounded-sm text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "all", label: "All", count: stats.total },
                    { id: "active", label: "Active", count: stats.active },
                    {
                      id: "suspended",
                      label: "Suspended",
                      count: stats.suspended,
                    },
                  ] as const
                ).map((item) => (
                  <Button
                    key={item.id}
                    type="button"
                    size="xs"
                    variant={statusFilter === item.id ? "default" : "outline"}
                    onClick={() => {
                      setStatusFilter(item.id);
                      setPage(1);
                    }}
                    className="gap-1.5"
                  >
                    <span>{item.label}</span>
                    <span
                      className={cn(
                        "tabular-nums text-[10px]",
                        statusFilter === item.id
                          ? "opacity-80"
                          : "text-muted-foreground"
                      )}
                    >
                      {item.count}
                    </span>
                  </Button>
                ))}

                <span className="mx-1 hidden h-4 w-px bg-border sm:inline-block" />

                {(
                  [
                    { id: "all", label: "All Plans", count: stats.total },
                    { id: "pro", label: "Pro", count: stats.pro },
                    { id: "free", label: "Free", count: stats.free },
                  ] as const
                ).map((item) => (
                  <Button
                    key={item.id}
                    type="button"
                    size="xs"
                    variant={planFilter === item.id ? "default" : "outline"}
                    onClick={() => {
                      setPlanFilter(item.id);
                      setPage(1);
                    }}
                    className="gap-1.5"
                  >
                    <span>{item.label}</span>
                    <span
                      className={cn(
                        "tabular-nums text-[10px]",
                        planFilter === item.id
                          ? "opacity-80"
                          : "text-muted-foreground"
                      )}
                    >
                      {item.count}
                    </span>
                  </Button>
                ))}
              </div>
            </div>
          </div>

          <div className="divide-y divide-border/70">
            {filteredTenants.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
                <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <Building2 className="size-5" />
                </div>
                <p className="text-sm font-medium">
                  {stats.total === 0
                    ? "No organizations registered yet"
                    : "No organizations match your filters"}
                </p>
                <p className="max-w-sm text-xs text-muted-foreground">
                  {stats.total === 0
                    ? "New workspaces will appear here as users register."
                    : "Try adjusting your search query, status, or plan filter."}
                </p>
                {hasActiveFilters && (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={resetFilters}
                    className="mt-1"
                  >
                    Clear filters
                  </Button>
                )}
              </div>
            ) : (
              paginatedTenants.map((tenant) => {
                const plan = getTenantPlan(tenant);
                const isPro = plan === "pro";
                const isActive = tenant.status === "active";
                const nextStatus: TenantStatus = isActive
                  ? "suspended"
                  : "active";

                const isMenuOpen = openMenuId === tenant.id;

                return (
                <div
                  key={tenant.id}
                  role="link"
                  tabIndex={0}
                  onClick={() => router.push(`/platform/tenants/${tenant.id}`)}
                  onKeyDown={(e) => {
                    if (
                      e.target === e.currentTarget &&
                      (e.key === "Enter" || e.key === " ")
                    ) {
                      e.preventDefault();
                      router.push(`/platform/tenants/${tenant.id}`);
                    }
                  }}
                  className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-muted/35 focus-visible:bg-muted/35 focus-visible:outline-none sm:px-5"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
                    <div
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-lg border text-xs font-semibold",
                        isPro
                          ? "border-primary/30 bg-primary/10 text-primary"
                          : "border-border/70 bg-secondary/70 text-secondary-foreground"
                      )}
                    >
                      {getInitials(tenant.name)}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <Link
                          href={`/platform/tenants/${tenant.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="truncate text-sm font-semibold hover:underline"
                        >
                          {tenant.name}
                        </Link>
                        <Badge variant={isActive ? "success" : "destructive"}>
                          <span
                            className={`size-1.5 rounded-full ${
                              isActive ? "bg-emerald-500" : "bg-rose-500"
                            }`}
                          />
                          {tenant.status}
                        </Badge>
                        <Badge
                          variant={isPro ? "default" : "secondary"}
                          className="gap-1"
                        >
                          {isPro && <Sparkles className="size-2.5" />}
                          {isPro ? "Pro" : "Free"}
                        </Badge>
                        <Badge
                          variant="outline"
                          className="gap-1 tabular-nums"
                        >
                          <Users className="size-2.5" />
                          {tenant.memberCount}{" "}
                          {tenant.memberCount === 1 ? "member" : "members"}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                        <span className="truncate font-mono text-[11px]">
                          /{tenant.slug}
                        </span>
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleCopyId(tenant.id);
                          }}
                          title={`Copy ID: ${tenant.id}`}
                          className="inline-flex items-center gap-1 rounded px-1 py-0.5 font-mono text-[11px] transition-colors hover:bg-muted hover:text-foreground"
                        >
                          <span>{tenant.id.slice(0, 8)}…</span>
                          {copiedId === tenant.id ? (
                            <Check className="size-3 text-emerald-500" />
                          ) : (
                            <Copy className="size-3" />
                          )}
                        </button>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          Created {formatRelativeTime(tenant.created_at)}
                        </span>
                        {isPro && tenant.plan_expires_at && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums text-primary/90">
                              Pro until {formatShortDate(tenant.plan_expires_at)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div
                    ref={isMenuOpen ? menuContainerRef : undefined}
                    className="relative shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Actions for ${tenant.name}`}
                      aria-haspopup="menu"
                      aria-expanded={isMenuOpen}
                      onClick={() =>
                        setOpenMenuId((prev) =>
                          prev === tenant.id ? null : tenant.id
                        )
                      }
                    >
                      <MoreVertical className="size-4" />
                    </Button>

                    {isMenuOpen && (
                      <div
                        role="menu"
                        aria-label={`Options for ${tenant.name}`}
                        className="absolute right-0 z-30 mt-1 w-44 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg"
                      >
                        <Link
                          role="menuitem"
                          href={`/platform/tenants/${tenant.id}`}
                          onClick={() => setOpenMenuId(null)}
                          className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-muted"
                        >
                          <Eye className="size-3.5 text-muted-foreground" />
                          Inspect
                        </Link>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOpenMenuId(null);
                            setTarget({ tenant, nextStatus });
                          }}
                          className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors hover:bg-muted"
                        >
                          {isActive ? (
                            <>
                              <PauseCircle className="size-3.5 text-amber-500" />
                              Suspend
                            </>
                          ) : (
                            <>
                              <PlayCircle className="size-3.5 text-emerald-500" />
                              Activate
                            </>
                          )}
                        </button>
                        <div className="my-1 h-px bg-border/70" />
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOpenMenuId(null);
                            setDeleteTarget(tenant);
                          }}
                          className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-destructive transition-colors hover:bg-destructive/10"
                        >
                          <Trash2 className="size-3.5" />
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <PaginationControls
          currentPage={safePage}
          totalItems={filteredTenants.length}
          pageSize={pageSize}
          onPageChange={setPage}
          itemLabel="organizations"
        />
      </Card>

        <ConfirmDialog
          open={Boolean(target)}
          title={
            target?.nextStatus === "suspended"
              ? "Suspend organization"
              : "Activate organization"
          }
          description={
            target?.nextStatus === "suspended"
              ? `Suspend "${target.tenant.name}"? Members will be blocked from creating or editing data until reactivated.`
              : `Reactivate "${target?.tenant.name}"?`
          }
          confirmLabel={
            target?.nextStatus === "suspended" ? "Suspend" : "Activate"
          }
          onConfirm={handleConfirmStatus}
          onCancel={() => setTarget(null)}
        />

        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete organization permanently"
          description={
            deleteTarget
              ? `Delete "${deleteTarget.name}" (/${deleteTarget.slug}) and all of its projects, tasks, conversations, and memberships? This cannot be undone.`
              : ""
          }
          confirmLabel="Delete permanently"
          loading={deleteLoading}
          onConfirm={handleConfirmDelete}
          onCancel={() => {
            if (!deleteLoading) setDeleteTarget(null);
          }}
        />
    </div>
  );
}
