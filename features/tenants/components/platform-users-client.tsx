"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpDown,
  Building2,
  Calendar,
  Check,
  Copy,
  Eye,
  MoreVertical,
  RotateCcw,
  Shield,
  ShieldOff,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  UserX,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { formatRelativeTime, getInitials } from "@/lib/utils/format";
import { cn } from "@/lib/utils";
import type {
  PlatformTenantItem,
  PlatformUserItem,
  PlatformUserMembershipItem,
} from "@/features/tenants/lib/platform-data";
import type { OrganizationRole } from "@/types/database";

type RoleFilter = "all" | "super_admin" | "standard";
type MembershipFilter = "all" | "in_orgs" | "no_orgs";
type SortOption = "newest" | "oldest" | "name" | "orgs";

const SORT_LABELS: Record<SortOption, string> = {
  newest: "Newest first",
  oldest: "Oldest first",
  name: "Name (A–Z)",
  orgs: "Most orgs",
};

function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function PlatformUsersClient({
  initialUsers,
  tenants,
  currentUserId,
}: {
  initialUsers: PlatformUserItem[];
  tenants: PlatformTenantItem[];
  currentUserId: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [users, setUsers] = useState<PlatformUserItem[]>(() =>
    initialUsers.filter((u) => u.id !== currentUserId)
  );
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [membershipFilter, setMembershipFilter] =
    useState<MembershipFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [inspectedUserId, setInspectedUserId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [assignTenantId, setAssignTenantId] = useState("");
  const [assignRole, setAssignRole] = useState<OrganizationRole>("member");
  const [assigningOrg, setAssigningOrg] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  const [roleTarget, setRoleTarget] = useState<{
    user: PlatformUserItem;
    grant: boolean;
  } | null>(null);
  const [deleteUserTarget, setDeleteUserTarget] =
    useState<PlatformUserItem | null>(null);
  const [deleteUserLoading, setDeleteUserLoading] = useState(false);

  const [removeMembershipTarget, setRemoveMembershipTarget] = useState<{
    user: PlatformUserItem;
    membership: PlatformUserMembershipItem;
  } | null>(null);
  const [removeMembershipLoading, setRemoveMembershipLoading] = useState(false);

  const inspectedUser = useMemo(
    () => users.find((u) => u.id === inspectedUserId) ?? null,
    [users, inspectedUserId]
  );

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

  useEffect(() => {
    if (!inspectedUserId) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(e: KeyboardEvent) {
      if (
        e.key === "Escape" &&
        !roleTarget &&
        !deleteUserTarget &&
        !removeMembershipTarget
      ) {
        setInspectedUserId(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [inspectedUserId, roleTarget, deleteUserTarget, removeMembershipTarget]);

  const stats = useMemo(() => {
    let superAdmins = 0;
    let inOrgs = 0;
    let noOrgsStandard = 0;

    for (const u of users) {
      if (u.isSuperAdmin) superAdmins += 1;
      if (u.orgCount > 0) inOrgs += 1;
      else if (!u.isSuperAdmin) noOrgsStandard += 1;
    }

    return {
      total: users.length,
      superAdmins,
      standard: users.length - superAdmins,
      inOrgs,
      noOrgs: noOrgsStandard,
    };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();

    const filtered = users.filter((u) => {
      if (roleFilter === "super_admin" && !u.isSuperAdmin) return false;
      if (roleFilter === "standard" && u.isSuperAdmin) return false;
      if (membershipFilter === "in_orgs" && u.orgCount === 0) return false;
      if (
        membershipFilter === "no_orgs" &&
        (u.orgCount > 0 || u.isSuperAdmin)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q)
      );
    });

    return filtered.sort((a, b) => {
      switch (sortBy) {
        case "oldest":
          return (
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          );
        case "name":
          return (a.fullName || a.email).localeCompare(b.fullName || b.email);
        case "orgs":
          return b.orgCount - a.orgCount;
        case "newest":
        default:
          return (
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
      }
    });
  }, [users, query, roleFilter, membershipFilter, sortBy]);

  const hasActiveFilters =
    query.trim().length > 0 ||
    roleFilter !== "all" ||
    membershipFilter !== "all";

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedUsers = filteredUsers.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  function resetFilters() {
    setQuery("");
    setRoleFilter("all");
    setMembershipFilter("all");
    setPage(1);
  }

  function openInspector(user: PlatformUserItem) {
    setInspectedUserId(user.id);
    setEditingName(user.fullName);
    setAssignTenantId("");
    setAssignRole("member");
  }

  async function handleAssignToOrg(e: React.FormEvent) {
    e.preventDefault();
    if (!inspectedUser || !assignTenantId) return;

    const targetTenant = tenants.find((t) => t.id === assignTenantId);
    if (!targetTenant) return;

    setAssigningOrg(true);
    try {
      const res = await fetch(
        `/api/platform/tenants/${assignTenantId}/members`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: inspectedUser.id,
            role: assignRole,
          }),
        }
      );
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(
          "Could not add to organization",
          payload?.error?.message ?? "Failed to assign user"
        );
        return;
      }

      const newMembership: PlatformUserMembershipItem = {
        tenantId: targetTenant.id,
        tenantName: targetTenant.name,
        tenantSlug: targetTenant.slug,
        tenantStatus: targetTenant.status,
        role: assignRole,
      };

      setUsers((prev) =>
        prev.map((u) =>
          u.id === inspectedUser.id
            ? {
                ...u,
                orgCount: u.orgCount + 1,
                memberships: [...u.memberships, newMembership],
              }
            : u
        )
      );
      setAssignTenantId("");
      setAssignRole("member");
      toast.success(
        "Added to organization",
        `${inspectedUser.fullName || inspectedUser.email} added to ${targetTenant.name}`
      );
      router.refresh();
    } catch {
      toast.error("Network error", "Could not assign user to organization.");
    } finally {
      setAssigningOrg(false);
    }
  }

  async function handleCopyId(id: string) {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
      toast.success("User ID copied", id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      toast.error("Copy failed", "Could not copy user ID to clipboard.");
    }
  }

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault();
    if (!inspectedUser) return;
    const nextName = editingName.trim();
    if (!nextName || nextName === inspectedUser.fullName) return;

    const previousUsers = users;
    setSavingName(true);
    setUsers((prev) =>
      prev.map((u) =>
        u.id === inspectedUser.id ? { ...u, fullName: nextName } : u
      )
    );

    try {
      const res = await fetch(`/api/platform/users/${inspectedUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: nextName }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setUsers(previousUsers);
        toast.error(
          "Could not update user",
          payload?.error?.message ?? "Failed to update display name"
        );
        return;
      }

      toast.success("Display name updated", nextName);
      router.refresh();
    } catch {
      setUsers(previousUsers);
      toast.error("Network error", "Could not update user.");
    } finally {
      setSavingName(false);
    }
  }

  async function handleConfirmRoleChange() {
    if (!roleTarget) return;
    const { user: targetUser, grant } = roleTarget;
    const previousUsers = users;

    setRoleTarget(null);
    setUsers((prev) =>
      prev.map((u) =>
        u.id === targetUser.id ? { ...u, isSuperAdmin: grant } : u
      )
    );

    try {
      const res = await fetch(`/api/platform/users/${targetUser.id}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isSuperAdmin: grant }),
      });

      const payload = await res.json();
      if (!res.ok) {
        const msg =
          payload?.error?.message ?? "Failed to update platform role";
        setUsers(previousUsers);
        toast.error("Could not update role", msg);
        return;
      }

      toast.success(
        grant ? "Super Admin granted" : "Super Admin revoked",
        targetUser.email || targetUser.id
      );

      setUsers((prev) =>
        prev.map((u) =>
          u.id === targetUser.id
            ? { ...u, isSuperAdmin: Boolean(payload.data?.is_super_admin) }
            : u
        )
      );
      router.refresh();
    } catch {
      setUsers(previousUsers);
      toast.error("Network error", "Could not update platform role.");
    }
  }

  async function handleOrgRoleChange(
    user: PlatformUserItem,
    membership: PlatformUserMembershipItem,
    nextRole: OrganizationRole
  ) {
    if (membership.role === nextRole) return;
    const previousUsers = users;

    setUsers((prev) =>
      prev.map((u) =>
        u.id === user.id
          ? {
              ...u,
              memberships: u.memberships.map((m) =>
                m.tenantId === membership.tenantId
                  ? { ...m, role: nextRole }
                  : m
              ),
            }
          : u
      )
    );

    try {
      const res = await fetch(
        `/api/platform/tenants/${membership.tenantId}/members/${user.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: nextRole }),
        }
      );
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setUsers(previousUsers);
        toast.error(
          "Could not update organization role",
          payload?.error?.message ?? "Failed to update role"
        );
        return;
      }

      toast.success(
        "Organization role updated",
        `${user.fullName || user.email} is now ${nextRole} in ${membership.tenantName}`
      );
      router.refresh();
    } catch {
      setUsers(previousUsers);
      toast.error("Network error", "Could not update organization role.");
    }
  }

  async function handleConfirmRemoveMembership() {
    if (!removeMembershipTarget) return;
    const { user, membership } = removeMembershipTarget;
    setRemoveMembershipLoading(true);

    try {
      const res = await fetch(
        `/api/platform/tenants/${membership.tenantId}/members/${user.id}`,
        { method: "DELETE" }
      );
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(
          "Could not remove from organization",
          payload?.error?.message ?? "Failed to remove member"
        );
        return;
      }

      setUsers((prev) =>
        prev.map((u) =>
          u.id === user.id
            ? {
                ...u,
                orgCount: Math.max(0, u.orgCount - 1),
                memberships: u.memberships.filter(
                  (m) => m.tenantId !== membership.tenantId
                ),
              }
            : u
        )
      );
      setRemoveMembershipTarget(null);
      toast.success(
        "Removed from organization",
        `${user.fullName || user.email} removed from ${membership.tenantName}`
      );
      router.refresh();
    } catch {
      toast.error("Network error", "Could not remove member.");
    } finally {
      setRemoveMembershipLoading(false);
    }
  }

  async function handleConfirmDeleteUser() {
    if (!deleteUserTarget) return;
    const targetUser = deleteUserTarget;
    setDeleteUserLoading(true);

    try {
      const res = await fetch(`/api/platform/users/${targetUser.id}`, {
        method: "DELETE",
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(
          "Could not delete user",
          payload?.error?.message ?? "Failed to delete user"
        );
        return;
      }

      setUsers((prev) => prev.filter((u) => u.id !== targetUser.id));
      if (inspectedUserId === targetUser.id) setInspectedUserId(null);
      setDeleteUserTarget(null);
      toast.success(
        "User account deleted",
        targetUser.email || targetUser.fullName
      );
      router.refresh();
    } catch {
      toast.error("Network error", "Could not delete user account.");
    } finally {
      setDeleteUserLoading(false);
    }
  }

  const isInspectedNameDirty =
    inspectedUser !== null &&
    editingName.trim().length > 0 &&
    editingName.trim() !== inspectedUser.fullName;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">
          Global Users
        </h1>
        <p className="text-sm text-muted-foreground">
          Monitor user accounts, inspect organization memberships, fix roles,
          and manage platform Super Admin access.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Total Users" value={stats.total} icon={Users} />
        <StatCard
          label="Super Admins"
          value={stats.superAdmins}
          sub={`${stats.standard} standard`}
          icon={Shield}
          iconClassName="text-primary"
        />
        <StatCard
          label="In Organizations"
          value={stats.inOrgs}
          sub={
            stats.total > 0
              ? `${Math.round((stats.inOrgs / stats.total) * 100)}% active`
              : "No users"
          }
          icon={UserCheck}
          iconClassName="text-emerald-600 dark:text-emerald-400"
        />
        <StatCard
          label="Unassigned"
          value={stats.noOrgs}
          sub={stats.noOrgs === 0 ? "All in orgs" : "0 organizations"}
          icon={UserX}
          iconClassName={
            stats.noOrgs > 0
              ? "text-amber-600 dark:text-amber-400"
              : "text-muted-foreground"
          }
        />
      </div>

      <Card className="gap-0 overflow-visible p-0">
        <div className="space-y-3 border-b border-border/70 px-4 py-4 sm:px-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Registered Users
              </span>
              <Badge variant="secondary" className="tabular-nums">
                {hasActiveFilters
                  ? `${filteredUsers.length} of ${stats.total}`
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
                    aria-label="Sort users"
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
                    <SelectItem value="orgs" className="text-xs">
                      Most orgs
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
                placeholder="Search name, email, or ID..."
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
                  {
                    id: "super_admin",
                    label: "Super Admins",
                    count: stats.superAdmins,
                  },
                  { id: "standard", label: "Standard", count: stats.standard },
                ] as const
              ).map((item) => (
                <Button
                  key={item.id}
                  type="button"
                  size="xs"
                  variant={roleFilter === item.id ? "default" : "outline"}
                  onClick={() => {
                    setRoleFilter(item.id);
                    setPage(1);
                  }}
                  className="gap-1.5"
                >
                  <span>{item.label}</span>
                  <span
                    className={cn(
                      "tabular-nums text-[10px]",
                      roleFilter === item.id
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
                  { id: "all", label: "All Orgs", count: stats.total },
                  { id: "in_orgs", label: "In Orgs", count: stats.inOrgs },
                  { id: "no_orgs", label: "No Orgs", count: stats.noOrgs },
                ] as const
              ).map((item) => (
                <Button
                  key={item.id}
                  type="button"
                  size="xs"
                  variant={membershipFilter === item.id ? "default" : "outline"}
                  onClick={() => {
                    setMembershipFilter(item.id);
                    setPage(1);
                  }}
                  className="gap-1.5"
                >
                  <span>{item.label}</span>
                  <span
                    className={cn(
                      "tabular-nums text-[10px]",
                      membershipFilter === item.id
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
          {filteredUsers.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
              <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Users className="size-5" />
              </div>
              <p className="text-sm font-medium">
                {stats.total === 0
                  ? "No registered users yet"
                  : "No users match your filters"}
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
            paginatedUsers.map((u) => {
              const displayName = u.fullName || u.email || u.id;
              const isMenuOpen = openMenuId === u.id;

              return (
                <div
                  key={u.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openInspector(u)}
                  onKeyDown={(e) => {
                    if (
                      e.target === e.currentTarget &&
                      (e.key === "Enter" || e.key === " ")
                    ) {
                      e.preventDefault();
                      openInspector(u);
                    }
                  }}
                  className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-muted/35 focus-visible:bg-muted/35 focus-visible:outline-none sm:px-5"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
                    <div
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                        u.isSuperAdmin
                          ? "border-primary/30 bg-primary/10 text-primary"
                          : "border-border/70 bg-secondary/70 text-secondary-foreground"
                      )}
                    >
                      {getInitials(displayName)}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <span className="truncate text-sm font-semibold">
                          {displayName}
                        </span>
                        {u.isSuperAdmin && (
                          <Badge className="gap-1">
                            <Shield className="size-3" />
                            super_admin
                          </Badge>
                        )}
                        <Badge
                          variant="outline"
                          className="gap-1 tabular-nums"
                        >
                          <Building2 className="size-2.5" />
                          {u.orgCount} {u.orgCount === 1 ? "org" : "orgs"}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                        <span className="truncate">{u.email}</span>
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleCopyId(u.id);
                          }}
                          title={`Copy ID: ${u.id}`}
                          className="inline-flex items-center gap-1 rounded px-1 py-0.5 font-mono text-[11px] transition-colors hover:bg-muted hover:text-foreground"
                        >
                          <span>{u.id.slice(0, 8)}…</span>
                          {copiedId === u.id ? (
                            <Check className="size-3 text-emerald-500" />
                          ) : (
                            <Copy className="size-3" />
                          )}
                        </button>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          Joined {formatShortDate(u.createdAt)} (
                          {formatRelativeTime(u.createdAt)})
                        </span>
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
                      aria-label={`Actions for ${displayName}`}
                      aria-haspopup="menu"
                      aria-expanded={isMenuOpen}
                      onClick={() =>
                        setOpenMenuId((prev) => (prev === u.id ? null : u.id))
                      }
                    >
                      <MoreVertical className="size-4" />
                    </Button>

                    {isMenuOpen && (
                      <div
                        role="menu"
                        aria-label={`Options for ${displayName}`}
                        className="absolute right-0 z-30 mt-1 w-48 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg"
                      >
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOpenMenuId(null);
                            openInspector(u);
                          }}
                          className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors hover:bg-muted"
                        >
                          <Eye className="size-3.5 text-muted-foreground" />
                          Inspect &amp; manage
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOpenMenuId(null);
                            setRoleTarget({
                              user: u,
                              grant: !u.isSuperAdmin,
                            });
                          }}
                          className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors hover:bg-muted"
                        >
                          {u.isSuperAdmin ? (
                            <>
                              <ShieldOff className="size-3.5 text-amber-500" />
                              Revoke Super Admin
                            </>
                          ) : (
                            <>
                              <Shield className="size-3.5 text-primary" />
                              Make Super Admin
                            </>
                          )}
                        </button>
                        <div className="my-1 h-px bg-border/70" />
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOpenMenuId(null);
                            setDeleteUserTarget(u);
                          }}
                          className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-destructive transition-colors hover:bg-destructive/10"
                        >
                          <Trash2 className="size-3.5" />
                          Delete account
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
          totalItems={filteredUsers.length}
          pageSize={pageSize}
          onPageChange={setPage}
          itemLabel="users"
        />
      </Card>

      {inspectedUser && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`Manage ${inspectedUser.fullName || inspectedUser.email}`}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setInspectedUserId(null);
            }
          }}
        >
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-background shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-border/70 px-5 py-4">
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                    inspectedUser.isSuperAdmin
                      ? "border-primary/30 bg-primary/10 text-primary"
                      : "border-border/70 bg-secondary/70 text-secondary-foreground"
                  )}
                >
                  {getInitials(
                    inspectedUser.fullName ||
                      inspectedUser.email ||
                      inspectedUser.id
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-base font-semibold">
                      {inspectedUser.fullName || inspectedUser.email}
                    </h2>
                    {inspectedUser.isSuperAdmin && (
                      <Badge className="gap-1">
                        <Shield className="size-3" />
                        super_admin
                      </Badge>
                    )}
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {inspectedUser.email}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Close user details"
                onClick={() => setInspectedUserId(null)}
              >
                <X className="size-4" />
              </Button>
            </div>

            <div className="space-y-5 p-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <button
                  type="button"
                  onClick={() => void handleCopyId(inspectedUser.id)}
                  className="inline-flex items-center gap-1 rounded bg-muted/60 px-2 py-0.5 font-mono text-[11px] transition-colors hover:bg-muted hover:text-foreground"
                >
                  <span>ID: {inspectedUser.id.slice(0, 8)}…</span>
                  {copiedId === inspectedUser.id ? (
                    <Check className="size-3 text-emerald-500" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                </button>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Calendar className="size-3" />
                  Joined {formatShortDate(inspectedUser.createdAt)}
                </span>
              </div>

              <form onSubmit={handleSaveName} className="space-y-2">
                <Label htmlFor="modal-user-name">Display Name</Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    id="modal-user-name"
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    required
                  />
                  <Button
                    type="submit"
                    size="sm"
                    disabled={!isInspectedNameDirty || savingName}
                    className="w-full shrink-0 sm:w-auto"
                  >
                    {savingName ? "Saving..." : "Save name"}
                  </Button>
                </div>
              </form>

              <div className="space-y-2">
                <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  Organization Memberships ({inspectedUser.memberships.length})
                </p>
                {inspectedUser.memberships.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border/70 px-3 py-4 text-center text-xs text-muted-foreground">
                    This user does not belong to any organization.
                  </p>
                ) : (
                  <div className="divide-y divide-border/70 rounded-lg border border-border/80">
                    {inspectedUser.memberships.map((m) => (
                      <div
                        key={m.tenantId}
                        className="flex flex-col justify-between gap-2.5 px-3.5 py-2.5 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/platform/tenants/${m.tenantId}`}
                              className="truncate text-xs font-semibold hover:underline"
                            >
                              {m.tenantName}
                            </Link>
                            <Badge
                              variant={
                                m.tenantStatus === "active"
                                  ? "success"
                                  : "destructive"
                              }
                            >
                              {m.tenantStatus}
                            </Badge>
                          </div>
                          <p className="truncate font-mono text-[11px] text-muted-foreground">
                            /{m.tenantSlug}
                          </p>
                        </div>

                        <div className="flex w-full items-center justify-end gap-2 sm:w-auto sm:shrink-0">
                          <Select
                            value={m.role}
                            onValueChange={(val) => {
                              if (val) {
                                void handleOrgRoleChange(
                                  inspectedUser,
                                  m,
                                  val as OrganizationRole
                                );
                              }
                            }}
                          >
                            <SelectTrigger
                              aria-label={`Role in ${m.tenantName}`}
                              className="h-7 w-24 rounded-md px-2 text-xs font-medium"
                            >
                              <SelectValue>{m.role}</SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="admin" className="text-xs">
                                admin
                              </SelectItem>
                              <SelectItem value="member" className="text-xs">
                                member
                              </SelectItem>
                            </SelectContent>
                          </Select>

                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            aria-label={`Remove from ${m.tenantName}`}
                            title="Remove from organization"
                            onClick={() =>
                              setRemoveMembershipTarget({
                                user: inspectedUser,
                                membership: m,
                              })
                            }
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <UserMinus className="size-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {(() => {
                const memberTenantIds = new Set(
                  inspectedUser.memberships.map((m) => m.tenantId)
                );
                const availableTenants = tenants.filter(
                  (t) => !memberTenantIds.has(t.id)
                );
                const selectedTenant = availableTenants.find(
                  (t) => t.id === assignTenantId
                );

                if (availableTenants.length === 0) return null;

                return (
                  <form
                    onSubmit={handleAssignToOrg}
                    className="space-y-2 rounded-lg border border-border/70 bg-muted/20 p-3"
                  >
                    <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      Add to Organization
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Select
                        value={assignTenantId}
                        onValueChange={(val) => {
                          if (val) setAssignTenantId(val);
                        }}
                      >
                        <SelectTrigger
                          aria-label="Select organization"
                          className="h-8 flex-1 text-xs"
                        >
                          <SelectValue>
                            {selectedTenant
                              ? selectedTenant.name
                              : "Select organization..."}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {availableTenants.map((t) => (
                            <SelectItem
                              key={t.id}
                              value={t.id}
                              className="text-xs"
                            >
                              {t.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      <Select
                        value={assignRole}
                        onValueChange={(val) => {
                          if (val) setAssignRole(val as OrganizationRole);
                        }}
                      >
                        <SelectTrigger
                          aria-label="Select role"
                          className="h-8 w-full sm:w-24 text-xs"
                        >
                          <SelectValue>{assignRole}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="member" className="text-xs">
                            member
                          </SelectItem>
                          <SelectItem value="admin" className="text-xs">
                            admin
                          </SelectItem>
                        </SelectContent>
                      </Select>

                      <Button
                        type="submit"
                        size="sm"
                        disabled={!assignTenantId || assigningOrg}
                        className="w-full gap-1.5 sm:w-auto"
                      >
                        <UserPlus className="size-3.5" />
                        {assigningOrg ? "Adding..." : "Add"}
                      </Button>
                    </div>
                  </form>
                );
              })()}

              <div className="flex flex-col gap-2 border-t border-border/70 pt-4 sm:flex-row sm:justify-between">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full gap-1.5 sm:w-auto"
                  onClick={() =>
                    setRoleTarget({
                      user: inspectedUser,
                      grant: !inspectedUser.isSuperAdmin,
                    })
                  }
                >
                  {inspectedUser.isSuperAdmin ? (
                    <>
                      <ShieldOff className="size-3.5 text-amber-500" />
                      Revoke Super Admin
                    </>
                  ) : (
                    <>
                      <Shield className="size-3.5 text-primary" />
                      Make Super Admin
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="w-full gap-1.5 sm:w-auto"
                  onClick={() => setDeleteUserTarget(inspectedUser)}
                >
                  <Trash2 className="size-3.5" />
                  Delete account
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(roleTarget)}
        title={
          roleTarget?.grant
            ? "Grant Super Admin privileges"
            : "Revoke Super Admin privileges"
        }
        description={
          roleTarget?.grant
            ? `Grant platform-wide Super Admin access to "${roleTarget.user.email || roleTarget.user.id}"? They will have full control over all tenants and users.`
            : `Revoke Super Admin access from "${roleTarget?.user.email || roleTarget?.user.id}"?`
        }
        confirmLabel={
          roleTarget?.grant ? "Grant Super Admin" : "Revoke Super Admin"
        }
        onConfirm={handleConfirmRoleChange}
        onCancel={() => setRoleTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(removeMembershipTarget)}
        title="Remove user from organization"
        description={
          removeMembershipTarget
            ? `Remove "${removeMembershipTarget.user.fullName || removeMembershipTarget.user.email}" from "${removeMembershipTarget.membership.tenantName}"?`
            : ""
        }
        confirmLabel="Remove member"
        loading={removeMembershipLoading}
        onConfirm={handleConfirmRemoveMembership}
        onCancel={() => {
          if (!removeMembershipLoading) setRemoveMembershipTarget(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteUserTarget)}
        title="Delete user account permanently"
        description={
          deleteUserTarget
            ? `Permanently delete "${deleteUserTarget.fullName || deleteUserTarget.email}"? This removes their account and memberships and cannot be undone.`
            : ""
        }
        confirmLabel="Delete account"
        loading={deleteUserLoading}
        onConfirm={handleConfirmDeleteUser}
        onCancel={() => {
          if (!deleteUserLoading) setDeleteUserTarget(null);
        }}
      />
    </div>
  );
}
