"use client";

import Link from "next/link";
import {
  Calendar,
  Check,
  Copy,
  Shield,
  ShieldOff,
  Trash2,
  UserMinus,
  UserPlus,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getInitials } from "@/lib/utils/format";
import { cn } from "@/lib/utils";
import type {
  PlatformTenantItem,
  PlatformUserItem,
  PlatformUserMembershipItem,
} from "@/features/tenants/lib/platform-data";
import type { OrganizationRole } from "@/types/database";

function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

interface PlatformUserDetailModalProps {
  user: PlatformUserItem;
  tenants: PlatformTenantItem[];
  editingName: string;
  onEditingNameChange: (value: string) => void;
  savingName: boolean;
  isNameDirty: boolean;
  onSaveName: (e: React.FormEvent) => void;
  assignTenantId: string;
  onAssignTenantIdChange: (value: string) => void;
  assignRole: OrganizationRole;
  onAssignRoleChange: (value: OrganizationRole) => void;
  assigningOrg: boolean;
  onAssignToOrg: (e: React.FormEvent) => void;
  copiedId: string | null;
  onCopyId: (id: string) => void;
  onOrgRoleChange: (
    user: PlatformUserItem,
    membership: PlatformUserMembershipItem,
    role: OrganizationRole
  ) => void;
  onRequestRemoveMembership: (
    user: PlatformUserItem,
    membership: PlatformUserMembershipItem
  ) => void;
  onRequestToggleSuperAdmin: (user: PlatformUserItem) => void;
  onRequestDeleteUser: (user: PlatformUserItem) => void;
  onClose: () => void;
}

export function PlatformUserDetailModal({
  user,
  tenants,
  editingName,
  onEditingNameChange,
  savingName,
  isNameDirty,
  onSaveName,
  assignTenantId,
  onAssignTenantIdChange,
  assignRole,
  onAssignRoleChange,
  assigningOrg,
  onAssignToOrg,
  copiedId,
  onCopyId,
  onOrgRoleChange,
  onRequestRemoveMembership,
  onRequestToggleSuperAdmin,
  onRequestDeleteUser,
  onClose,
}: PlatformUserDetailModalProps) {
  const memberTenantIds = new Set(user.memberships.map((m) => m.tenantId));
  const availableTenants = tenants.filter((t) => !memberTenantIds.has(t.id));
  const selectedTenant = availableTenants.find((t) => t.id === assignTenantId);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Manage ${user.fullName || user.email}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-background shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-border/70 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                user.isSuperAdmin
                  ? "border-primary/30 bg-primary/10 text-primary"
                  : "border-border/70 bg-secondary/70 text-secondary-foreground"
              )}
            >
              {getInitials(user.fullName || user.email || user.id)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-base font-semibold">
                  {user.fullName || user.email}
                </h2>
                {user.isSuperAdmin && (
                  <Badge className="gap-1">
                    <Shield className="size-3" />
                    super_admin
                  </Badge>
                )}
              </div>
              <p className="truncate text-xs text-muted-foreground">
                {user.email}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Close user details"
            onClick={onClose}
          >
            <X className="size-4" />
          </Button>
        </div>

        <div className="space-y-5 p-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <button
              type="button"
              onClick={() => onCopyId(user.id)}
              className="inline-flex items-center gap-1 rounded bg-muted/60 px-2 py-0.5 font-mono text-[11px] transition-colors hover:bg-muted hover:text-foreground"
            >
              <span>ID: {user.id.slice(0, 8)}…</span>
              {copiedId === user.id ? (
                <Check className="size-3 text-emerald-500" />
              ) : (
                <Copy className="size-3" />
              )}
            </button>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Calendar className="size-3" />
              Joined {formatShortDate(user.createdAt)}
            </span>
          </div>

          <form onSubmit={onSaveName} className="space-y-2">
            <Label htmlFor="modal-user-name">Display Name</Label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id="modal-user-name"
                value={editingName}
                onChange={(e) => onEditingNameChange(e.target.value)}
                required
              />
              <Button
                type="submit"
                size="sm"
                disabled={!isNameDirty || savingName}
                className="w-full shrink-0 sm:w-auto"
              >
                {savingName ? "Saving..." : "Save name"}
              </Button>
            </div>
          </form>

          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Organization Memberships ({user.memberships.length})
            </p>
            {user.memberships.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border/70 px-3 py-4 text-center text-xs text-muted-foreground">
                This user does not belong to any organization.
              </p>
            ) : (
              <div className="divide-y divide-border/70 rounded-lg border border-border/80">
                {user.memberships.map((m) => (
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
                            onOrgRoleChange(user, m, val as OrganizationRole);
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
                        onClick={() => onRequestRemoveMembership(user, m)}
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

          {availableTenants.length > 0 && (
            <form
              onSubmit={onAssignToOrg}
              className="space-y-2 rounded-lg border border-border/70 bg-muted/20 p-3"
            >
              <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                Add to Organization
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="min-w-0 flex-1">
                  <Select
                    value={assignTenantId}
                    onValueChange={(val) => {
                      if (val) onAssignTenantIdChange(val);
                    }}
                  >
                    <SelectTrigger
                      aria-label="Select organization"
                      className="h-8 w-full min-w-0 text-xs"
                    >
                      <SelectValue>
                        {selectedTenant
                          ? selectedTenant.name
                          : "Select organization..."}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {availableTenants.map((t) => (
                        <SelectItem key={t.id} value={t.id} className="text-xs">
                          {t.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <Select
                  value={assignRole}
                  onValueChange={(val) => {
                    if (val) onAssignRoleChange(val as OrganizationRole);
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
          )}

          <div className="flex flex-col gap-2 border-t border-border/70 pt-4 sm:flex-row sm:justify-between">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full gap-1.5 sm:w-auto"
              onClick={() => onRequestToggleSuperAdmin(user)}
            >
              {user.isSuperAdmin ? (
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
              onClick={() => onRequestDeleteUser(user)}
            >
              <Trash2 className="size-3.5" />
              Delete account
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
