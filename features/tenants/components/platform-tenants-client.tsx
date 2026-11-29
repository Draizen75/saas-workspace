"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { useToast } from "@/components/shared/toast-provider";
import type { PlatformTenantItem } from "@/features/tenants/lib/platform-data";
import type { Tenant, TenantStatus } from "@/types/database";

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
  const [target, setTarget] = useState<{
    tenant: PlatformTenantItem;
    nextStatus: TenantStatus;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  async function handleConfirmStatus() {
    if (!target) return;
    const { tenant: targetTenant, nextStatus } = target;
    const previousTenants = tenants;

    setError(null);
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
        setError(msg);
        toast.error("Could not update tenant", msg);
        return;
      }

      setTenants((prev) =>
        prev.map((t) =>
          t.id === targetTenant.id
            ? { ...(payload.data as Tenant), memberCount: t.memberCount }
            : t
        )
      );
      toast.success(
        nextStatus === "suspended" ? "Organization suspended" : "Organization activated",
        targetTenant.name
      );
      router.refresh();
    } catch {
      setTenants(previousTenants);
      setError("Network error while updating tenant status");
      toast.error("Network error", "Could not update tenant status.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Tenants</h1>
        <p className="text-sm text-muted-foreground">
          Search, inspect member counts, and suspend or activate organizations.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </div>
      )}

      <Card className="gap-0 overflow-hidden p-0">
        <div className="flex flex-col justify-between gap-4 border-b border-border/70 px-5 py-4 sm:flex-row sm:items-center">
          <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Registered Tenants ({filteredTenants.length})
          </span>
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
        </div>
        <div className="divide-y divide-border/70">
          {filteredTenants.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No tenants match your search.
            </p>
          ) : (
            filteredTenants.map((tenant) => {
              const nextStatus: TenantStatus =
                tenant.status === "active" ? "suspended" : "active";
              return (
                <div
                  key={tenant.id}
                  className="flex flex-col justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-muted/25 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/platform/tenants/${tenant.id}`}
                        className="truncate text-sm font-semibold hover:underline"
                      >
                        {tenant.name}
                      </Link>
                      <Badge
                        variant={
                          tenant.status === "active"
                            ? "success"
                            : "destructive"
                        }
                      >
                        <span
                          className={`size-1.5 rounded-full ${
                            tenant.status === "active"
                              ? "bg-emerald-500"
                              : "bg-rose-500"
                          }`}
                        />
                        {tenant.status}
                      </Badge>
                      <Badge variant="outline" className="tabular-nums">
                        {tenant.memberCount}{" "}
                        {tenant.memberCount === 1 ? "member" : "members"}
                      </Badge>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      /{tenant.slug} · {tenant.id}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Link href={`/platform/tenants/${tenant.id}`}>
                      <Button variant="outline" size="xs">
                        Inspect
                      </Button>
                    </Link>
                    <Button
                      variant={
                        tenant.status === "active" ? "destructive" : "default"
                      }
                      size="xs"
                      onClick={() => setTarget({ tenant, nextStatus })}
                    >
                      {tenant.status === "active" ? "Suspend" : "Activate"}
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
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
    </div>
  );
}
