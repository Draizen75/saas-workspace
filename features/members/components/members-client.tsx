"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Shield, Trash2, UserPlus, Users, X } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { StatCard } from "@/components/shared/stat-card";
import { useToast } from "@/components/shared/toast-provider";
import type { OrganizationRole, TenantStatus } from "@/types/database";

export interface MemberItem {
  id: string;
  userId: string;
  email: string;
  fullName: string;
  role: OrganizationRole;
  createdAt?: string;
}

function getInitials(label: string): string {
  const parts = label.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return label.slice(0, 2).toUpperCase();
}

export function MembersClient({
  tenantId,
  tenantStatus,
  currentUserId,
  currentRole,
  initialMembers,
}: {
  tenantId: string;
  tenantStatus: TenantStatus;
  currentUserId: string;
  currentRole: OrganizationRole;
  initialMembers: MemberItem[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [members, setMembers] = useState<MemberItem[]>(initialMembers);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | OrganizationRole>("all");
  const [showInvite, setShowInvite] = useState(false);
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<OrganizationRole>("member");
  const [error, setError] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<MemberItem | null>(null);

  const canManage = currentRole === "admin" && tenantStatus === "active";

  const adminCount = members.filter((m) => m.role === "admin").length;
  const memberCount = members.filter((m) => m.role === "member").length;

  const filteredMembers = members.filter((m) => {
    if (roleFilter !== "all" && m.role !== roleFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      m.fullName.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      m.userId.toLowerCase().includes(q)
    );
  });

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    const draftEmail = email.trim();
    const draftRole = inviteRole;
    if (!draftEmail) return;
    const tempId = `optimistic-${crypto.randomUUID()}`;

    setError(null);
    setEmail("");
    setShowInvite(false);
    setMembers((prev) => [
      ...prev,
      {
        id: tempId,
        userId: tempId,
        email: draftEmail,
        fullName: "",
        role: draftRole,
        createdAt: new Date().toISOString(),
      },
    ]);

    try {
      const res = await fetch(`/api/tenants/${tenantId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: draftEmail, role: draftRole }),
      });

      const payload = await res.json();
      if (!res.ok) {
        const msg = payload?.error?.message ?? "Failed to add member";
        setMembers((prev) => prev.filter((m) => m.id !== tempId));
        setEmail(draftEmail);
        setShowInvite(true);
        setError(msg);
        toast.error("Could not add member", msg);
        return;
      }

      const listRes = await fetch(`/api/tenants/${tenantId}/members`);
      if (listRes.ok) {
        const listPayload = await listRes.json();
        const mapped = (listPayload.data ?? []).map(
          (m: {
            id: string;
            user_id: string;
            created_at?: string;
            role: { name: OrganizationRole } | { name: OrganizationRole }[];
            profile:
              | { email: string | null; full_name: string }
              | { email: string | null; full_name: string }[];
          }) => {
            const roleObj = Array.isArray(m.role) ? m.role[0] : m.role;
            const profObj = Array.isArray(m.profile)
              ? m.profile[0]
              : m.profile;
            return {
              id: m.id,
              userId: m.user_id,
              email: profObj?.email ?? "",
              fullName: profObj?.full_name ?? "",
              role: roleObj?.name ?? "member",
              createdAt: m.created_at,
            };
          }
        );
        setMembers(mapped);
      }
      toast.success("Member added", `${draftEmail} (${draftRole})`);
      router.refresh();
    } catch {
      setMembers((prev) => prev.filter((m) => m.id !== tempId));
      setEmail(draftEmail);
      setShowInvite(true);
      setError("Network error while adding member");
      toast.error("Network error", "Could not add member.");
    }
  }

  async function handleRoleChange(member: MemberItem, newRole: OrganizationRole) {
    setError(null);
    const previousMembers = members;
    setMembers((prev) =>
      prev.map((m) =>
        m.userId === member.userId ? { ...m, role: newRole } : m
      )
    );

    try {
      const res = await fetch(
        `/api/tenants/${tenantId}/members/${member.userId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: newRole }),
        }
      );

      const payload = await res.json();
      if (!res.ok) {
        const msg = payload?.error?.message ?? "Failed to update role";
        setMembers(previousMembers);
        setError(msg);
        toast.error("Could not update role", msg);
        return;
      }

      toast.success("Role updated", `${member.email || "Member"} is now ${newRole}`);
      router.refresh();
    } catch {
      setMembers(previousMembers);
      setError("Network error while updating role");
      toast.error("Network error", "Could not update role.");
    }
  }

  async function handleRemove() {
    if (!removeTarget) return;
    const targetUserId = removeTarget.userId;
    const previousMembers = members;

    setError(null);
    setRemoveTarget(null);
    setMembers((prev) => prev.filter((m) => m.userId !== targetUserId));

    try {
      const res = await fetch(
        `/api/tenants/${tenantId}/members/${targetUserId}`,
        { method: "DELETE" }
      );
      const payload = await res.json();
      if (!res.ok) {
        const msg = payload?.error?.message ?? "Failed to remove member";
        setMembers(previousMembers);
        setError(msg);
        toast.error("Could not remove member", msg);
        return;
      }
      toast.success("Member removed");
      router.refresh();
    } catch {
      setMembers(previousMembers);
      setError("Network error while removing member");
      toast.error("Network error", "Could not remove member.");
    }
  }

  return (
    <div className="space-y-6">

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total Members" value={members.length} icon={Users} />
        <StatCard
          label="Admins"
          value={adminCount}
          icon={Shield}
          iconClassName="text-primary"
        />
        <StatCard label="Members" value={memberCount} icon={Users} />
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-400">
          {error}
        </div>
      )}

      <Card className="gap-0 overflow-hidden p-0">
        <div className="flex flex-col justify-between gap-3 border-b border-border/70 px-5 py-3.5 sm:flex-row sm:items-center">
          <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Roster ({filteredMembers.length})
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-52">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
              <Input
                placeholder="Search members..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-8"
              />
            </div>
            {(["all", "admin", "member"] as const).map((r) => (
              <Button
                key={r}
                type="button"
                size="xs"
                variant={roleFilter === r ? "default" : "outline"}
                onClick={() => setRoleFilter(r)}
              >
                {r === "all" ? "All" : r === "admin" ? "Admins" : "Members"}
              </Button>
            ))}
            {canManage && (
              <Button
                size="sm"
                variant={showInvite ? "outline" : "default"}
                className="ml-1 gap-1.5"
                onClick={() => setShowInvite((v) => !v)}
              >
                {showInvite ? (
                  <>
                    <X className="size-3.5" />
                    Cancel
                  </>
                ) : (
                  <>
                    <UserPlus className="size-3.5" />
                    Add Member
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
        <div className="divide-y divide-border/70">
          {filteredMembers.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No members match your filter.
            </p>
          ) : (
            filteredMembers.map((member) => {
              const displayName =
                member.fullName || member.email || member.userId;
              return (
                <div
                  key={member.id}
                  className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-[11px] font-semibold text-secondary-foreground">
                      {getInitials(displayName)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {displayName}
                        {member.userId === currentUserId && (
                          <span className="ml-2 text-xs text-muted-foreground">
                            (You)
                          </span>
                        )}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {member.email}
                        {member.createdAt &&
                          ` · Joined ${new Date(
                            member.createdAt
                          ).toLocaleDateString()}`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 pl-11 sm:pl-0">
                    {canManage ? (
                      <>
                        <Select
                          value={member.role}
                          onValueChange={(val) => {
                            if (val) {
                              void handleRoleChange(
                                member,
                                val as OrganizationRole
                              );
                            }
                          }}
                        >
                          <SelectTrigger
                            aria-label={`Role for ${member.email}`}
                            className="h-8 w-28 text-xs"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="member">member</SelectItem>
                            <SelectItem value="admin">admin</SelectItem>
                          </SelectContent>
                        </Select>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setRemoveTarget(member)}
                          aria-label={`Remove ${member.email}`}
                        >
                          <Trash2 className="size-3.5 text-destructive" />
                        </Button>
                      </>
                    ) : (
                      <Badge
                        variant={
                          member.role === "admin" ? "default" : "secondary"
                        }
                      >
                        {member.role}
                      </Badge>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Card>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title="Remove member"
        description={`Remove ${removeTarget?.email || "this user"} from the organization?`}
        confirmLabel="Remove"
        onConfirm={handleRemove}
        onCancel={() => setRemoveTarget(null)}
      />

      {canManage && showInvite && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="invite-member-title"
        >
          <Card className="w-full max-w-md shadow-lg">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle id="invite-member-title">
                Add Registered Member
              </CardTitle>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label="Close modal"
                onClick={() => setShowInvite(false)}
              >
                <X className="size-4" />
              </Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleInvite} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="invite-email">Registered user email</Label>
                  <Input
                    id="invite-email"
                    type="email"
                    placeholder="teammate@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="invite-role">Role</Label>
                  <Select
                    value={inviteRole}
                    onValueChange={(val) => {
                      if (val) setInviteRole(val as OrganizationRole);
                    }}
                  >
                    <SelectTrigger id="invite-role">
                      <SelectValue>
                        {inviteRole === "admin" ? "Admin" : "Member"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="member">Member</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowInvite(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit">Add to Workspace</Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
