"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/shared/toast-provider";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { TenantBillingSection } from "@/features/tenants/components/tenant-billing-section";
import type {
  OrganizationRole,
  PaymentRequest,
  PlatformBillingSettings,
  Tenant,
} from "@/types/database";

export function TenantSettingsForm({
  tenant,
  role,
  memberCount = 0,
  projectCount = 0,
  initialPaymentRequests = [],
  billingSettings,
}: {
  tenant: Tenant;
  role: OrganizationRole;
  memberCount?: number;
  projectCount?: number;
  initialPaymentRequests?: PaymentRequest[];
  billingSettings?: PlatformBillingSettings;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [name, setName] = useState(tenant.name);
  const [slug, setSlug] = useState(tenant.slug);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  const canEdit = role === "admin" && tenant.status === "active";

  async function handleCopyId() {
    await navigator.clipboard.writeText(tenant.id);
    setCopied(true);
    toast.info("Tenant ID copied");
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);

    try {
      const res = await fetch(`/api/tenants/${tenant.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, slug }),
      });

      const payload = await res.json();
      if (!res.ok) {
        const msg = payload?.error?.message ?? "Failed to update settings";
        toast.error("Could not save settings", msg);
        return;
      }

      toast.success("Organization settings updated");
      router.refresh();
    } catch {
      toast.error("Network error", "Could not save organization settings.");
    } finally {
      setSaving(false);
    }
  }

  const permissions =
    role === "admin"
      ? [
          "Update organization name and workspace handle",
          "Add, remove, and change roles of organization members",
          "Create, edit, archive, and delete projects and tasks",
          "Moderate and participate in #general conversations",
        ]
      : [
          "View organization projects, tasks, and member roster",
          "Update status on tasks assigned to you",
          "Participate in #general realtime conversations",
          "Read-only access to organization settings",
        ];

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>General</CardTitle>
            <CardDescription>
              {role === "admin"
                ? tenant.status === "active"
                  ? "Changes apply immediately for all organization members."
                  : "This organization is suspended and currently read-only."
                : "Only organization administrators can modify these settings."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="tenant-name">Organization name</Label>
                <Input
                  id="tenant-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={!canEdit}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tenant-slug">Workspace handle (slug)</Label>
                <Input
                  id="tenant-slug"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase())}
                  disabled={!canEdit}
                  required
                />
              </div>

              {canEdit && (
                <Button type="submit" disabled={saving} className="w-full sm:w-auto">
                  {saving ? "Saving..." : "Save changes"}
                </Button>
              )}
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="size-4" />
              Workspace Metadata &amp; Access
            </CardTitle>
            <CardDescription>
              Tenant isolation details and your current workspace permissions.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Tenant ID</Label>
              <div className="flex items-center gap-2">
                <Input
                  value={tenant.id}
                  readOnly
                  className="font-mono text-xs"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  onClick={handleCopyId}
                  aria-label="Copy Tenant ID"
                >
                  {copied ? (
                    <Check className="size-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="size-3.5" />
                  )}
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 border-y border-border/70 py-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">Status:</span>
                <Badge
                  variant={
                    tenant.status === "active" ? "success" : "destructive"
                  }
                >
                  {tenant.status}
                </Badge>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">Your Role:</span>
                <Badge variant={role === "admin" ? "default" : "secondary"}>
                  {role}
                </Badge>
              </div>
              <div className="text-muted-foreground">
                Created {new Date(tenant.created_at).toLocaleDateString()}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Your Permissions
              </p>
              <ul className="space-y-1.5 text-xs text-muted-foreground">
                {permissions.map((perm) => (
                  <li key={perm} className="flex items-center gap-2">
                    <span className="size-1.5 shrink-0 rounded-full bg-primary" />
                    <span>{perm}</span>
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>

      <TenantBillingSection
        tenant={tenant}
        role={role}
        memberCount={memberCount}
        projectCount={projectCount}
        initialPaymentRequests={initialPaymentRequests}
        billingSettings={billingSettings}
      />
    </div>
  );
}
