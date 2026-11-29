"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  LogOut,
  PauseCircle,
  Search,
  Shield,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import type { Tenant, TenantStatus } from "@/types/database";

export interface PlatformTenantItem extends Tenant {
  memberCount: number;
}

export interface PlatformUserItem {
  id: string;
  email: string;
  fullName: string;
  createdAt: string;
  orgCount: number;
}

export function PlatformTenantsClient({
  initialTenants,
  initialUsers,
}: {
  initialTenants: PlatformTenantItem[];
  initialUsers: PlatformUserItem[];
}) {
  const router = useRouter();
  const [tenants, setTenants] = useState<PlatformTenantItem[]>(initialTenants);
  const [query, setQuery] = useState("");
  const [userQuery, setUserQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | TenantStatus>("all");
  const [target, setTarget] = useState<{
    tenant: PlatformTenantItem;
    nextStatus: TenantStatus;
  } | null>(null);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeCount = tenants.filter((t) => t.status === "active").length;
  const suspendedCount = tenants.filter((t) => t.status === "suspended").length;

  const filteredTenants = tenants.filter((t) => {
    if (statusFilter !== "all" && t.status !== statusFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      t.slug.toLowerCase().includes(q) ||
      t.id.toLowerCase().includes(q)
    );
  });

  const filteredUsers = initialUsers.filter((u) => {
    const q = userQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.id.toLowerCase().includes(q)
    );
  });

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  async function handleConfirmStatus() {
    if (!target) return;
    setUpdating(true);
    setError(null);

    try {
      const res = await fetch(`/api/platform/tenants/${target.tenant.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: target.nextStatus }),
      });

      const payload = await res.json();
      if (!res.ok) {
        setError(payload?.error?.message ?? "Failed to update tenant status");
        return;
      }

      setTenants((prev) =>
        prev.map((t) =>
          t.id === target.tenant.id
            ? { ...(payload.data as Tenant), memberCount: t.memberCount }
            : t
        )
      );
      setTarget(null);
      router.refresh();
    } catch {
      setError("Network error while updating tenant status");
    } finally {
      setUpdating(false);
    }
  }

  return (
    <div className="min-h-screen bg-muted/20">
      <header className="border-b bg-background">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2 font-semibold">
            <Shield className="size-4" />
            <span>Platform Admin</span>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/workspace">
              <Button variant="ghost" size="sm" className="gap-1.5">
                <ArrowLeft className="size-3.5" />
                Workspaces
              </Button>
            </Link>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 text-muted-foreground"
              onClick={handleSignOut}
            >
              <LogOut className="size-4" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Platform Governance
          </h1>
          <p className="text-sm text-muted-foreground">
            Monitor all registered organizations, member counts, and platform users.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-1">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total Tenants
              </CardTitle>
              <Building2 className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold">{tenants.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-1">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Active
              </CardTitle>
              <CheckCircle2 className="size-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold">{activeCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-1">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Suspended
              </CardTitle>
              <PauseCircle className="size-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold">{suspendedCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-1">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Registered Users
              </CardTitle>
              <Users className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold">
                {initialUsers.length}
              </div>
            </CardContent>
          </Card>
        </div>

        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </div>
        )}

        <Card>
          <CardHeader className="gap-4 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>
              Registered Tenants ({filteredTenants.length})
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                <Input
                  placeholder="Search name or slug..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="pl-8"
                />
              </div>
              {(["all", "active", "suspended"] as const).map((status) => (
                <Button
                  key={status}
                  type="button"
                  size="xs"
                  variant={statusFilter === status ? "default" : "outline"}
                  onClick={() => setStatusFilter(status)}
                >
                  {status === "all"
                    ? "All"
                    : status === "active"
                      ? "Active"
                      : "Suspended"}
                </Button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="divide-y">
            {filteredTenants.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No tenants match your search.
              </p>
            ) : (
              filteredTenants.map((tenant) => {
                const nextStatus: TenantStatus =
                  tenant.status === "active" ? "suspended" : "active";
                return (
                  <div
                    key={tenant.id}
                    className="flex flex-col justify-between gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-medium">{tenant.name}</p>
                        <Badge
                          variant={
                            tenant.status === "active"
                              ? "success"
                              : "destructive"
                          }
                        >
                          {tenant.status}
                        </Badge>
                        <Badge variant="outline">
                          {tenant.memberCount}{" "}
                          {tenant.memberCount === 1 ? "member" : "members"}
                        </Badge>
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        /{tenant.slug} · {tenant.id}
                      </p>
                    </div>

                    <Button
                      variant={
                        tenant.status === "active" ? "destructive" : "outline"
                      }
                      size="sm"
                      onClick={() => setTarget({ tenant, nextStatus })}
                    >
                      {tenant.status === "active" ? "Suspend" : "Activate"}
                    </Button>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="gap-4 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>
              Global Users ({filteredUsers.length})
            </CardTitle>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
              <Input
                placeholder="Search user name or email..."
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                className="pl-8"
              />
            </div>
          </CardHeader>
          <CardContent className="divide-y">
            {filteredUsers.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No users match your search.
              </p>
            ) : (
              filteredUsers.map((u) => (
                <div
                  key={u.id}
                  className="flex flex-col justify-between gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {u.fullName || u.email || u.id}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {u.email || "No email"} · {u.id}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="secondary">
                      {u.orgCount} {u.orgCount === 1 ? "org" : "orgs"}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      Joined {new Date(u.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </main>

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
        loading={updating}
        onConfirm={handleConfirmStatus}
        onCancel={() => setTarget(null)}
      />
    </div>
  );
}
