"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import type { Tenant, TenantStatus } from "@/types/database";

export function PlatformTenantsClient({
  initialTenants,
}: {
  initialTenants: Tenant[];
}) {
  const router = useRouter();
  const [tenants, setTenants] = useState<Tenant[]>(initialTenants);
  const [target, setTarget] = useState<{
    tenant: Tenant;
    nextStatus: TenantStatus;
  } | null>(null);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
          t.id === target.tenant.id ? (payload.data as Tenant) : t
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
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 space-y-6">
      <div className="space-y-2">
        <Link
          href="/workspace"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Back to workspaces
        </Link>
        <div className="flex items-center gap-2">
          <Shield className="size-6" />
          <h1 className="text-2xl font-semibold tracking-tight">
            Platform Administration
          </h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Super Admin control plane for monitoring and managing registered tenants.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Registered Tenants ({tenants.length})</CardTitle>
        </CardHeader>
        <CardContent className="divide-y">
          {tenants.map((tenant) => {
            const nextStatus: TenantStatus =
              tenant.status === "active" ? "suspended" : "active";
            return (
              <div
                key={tenant.id}
                className="flex flex-col justify-between gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-medium">{tenant.name}</p>
                    <Badge
                      variant={
                        tenant.status === "active" ? "success" : "destructive"
                      }
                    >
                      {tenant.status}
                    </Badge>
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    /{tenant.slug} · {tenant.id}
                  </p>
                </div>

                <Button
                  variant={tenant.status === "active" ? "destructive" : "outline"}
                  size="sm"
                  onClick={() => setTarget({ tenant, nextStatus })}
                >
                  {tenant.status === "active" ? "Suspend" : "Activate"}
                </Button>
              </div>
            );
          })}
        </CardContent>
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
        loading={updating}
        onConfirm={handleConfirmStatus}
        onCancel={() => setTarget(null)}
      />
    </div>
  );
}
