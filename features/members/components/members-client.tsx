"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, UserPlus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import type { OrganizationRole, TenantStatus } from "@/types/database";

export interface MemberItem {
  id: string;
  userId: string;
  email: string;
  fullName: string;
  role: OrganizationRole;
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
  const [members, setMembers] = useState<MemberItem[]>(initialMembers);
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<OrganizationRole>("member");
  const [inviting, setInviting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<MemberItem | null>(null);
  const [removing, setRemoving] = useState(false);

  const canManage = currentRole === "admin" && tenantStatus === "active";

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInviting(true);

    try {
      const res = await fetch(`/api/tenants/${tenantId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role: inviteRole }),
      });

      const payload = await res.json();
      if (!res.ok) {
        setError(payload?.error?.message ?? "Failed to add member");
        return;
      }

      setEmail("");
      // Refresh list from API to get the joined profile
      const listRes = await fetch(`/api/tenants/${tenantId}/members`);
      if (listRes.ok) {
        const listPayload = await listRes.json();
        const mapped = (listPayload.data ?? []).map(
          (m: {
            id: string;
            user_id: string;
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
            };
          }
        );
        setMembers(mapped);
      }
      router.refresh();
    } catch {
      setError("Network error while adding member");
    } finally {
      setInviting(false);
    }
  }

  async function handleRoleChange(member: MemberItem, newRole: OrganizationRole) {
    setError(null);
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
        setError(payload?.error?.message ?? "Failed to update role");
        return;
      }

      setMembers((prev) =>
        prev.map((m) =>
          m.userId === member.userId ? { ...m, role: newRole } : m
        )
      );
      router.refresh();
    } catch {
      setError("Network error while updating role");
    }
  }

  async function handleRemove() {
    if (!removeTarget) return;
    setRemoving(true);
    setError(null);

    try {
      const res = await fetch(
        `/api/tenants/${tenantId}/members/${removeTarget.userId}`,
        { method: "DELETE" }
      );
      const payload = await res.json();
      if (!res.ok) {
        setError(payload?.error?.message ?? "Failed to remove member");
        return;
      }
      setMembers((prev) =>
        prev.filter((m) => m.userId !== removeTarget.userId)
      );
      setRemoveTarget(null);
      router.refresh();
    } catch {
      setError("Network error while removing member");
    } finally {
      setRemoving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Members</h1>
        <p className="text-sm text-muted-foreground">
          Manage organization membership and workspace roles.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </div>
      )}

      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="size-4" />
              Add Member
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleInvite}
              className="grid gap-3 sm:grid-cols-4 sm:items-end"
            >
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="invite-email">Registered user email</Label>
                <Input
                  id="invite-email"
                  type="email"
                  placeholder="teammate@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="invite-role">Role</Label>
                <Select
                  id="invite-role"
                  value={inviteRole}
                  onChange={(e) =>
                    setInviteRole(e.target.value as OrganizationRole)
                  }
                >
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                </Select>
              </div>
              <div>
                <Button type="submit" disabled={inviting} className="w-full">
                  {inviting ? "Adding..." : "Add Member"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="size-4" />
            Organization Roster ({members.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="divide-y">
          {members.map((member) => (
            <div
              key={member.id}
              className="flex flex-col justify-between gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">
                  {member.fullName || member.email || member.userId}
                  {member.userId === currentUserId && (
                    <span className="ml-2 text-xs text-muted-foreground">
                      (You)
                    </span>
                  )}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {member.email}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {canManage ? (
                  <>
                    <Select
                      aria-label={`Role for ${member.email}`}
                      value={member.role}
                      onChange={(e) =>
                        handleRoleChange(
                          member,
                          e.target.value as OrganizationRole
                        )
                      }
                      className="w-28"
                    >
                      <option value="member">member</option>
                      <option value="admin">admin</option>
                    </Select>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setRemoveTarget(member)}
                      aria-label={`Remove ${member.email}`}
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </>
                ) : (
                  <Badge
                    variant={member.role === "admin" ? "default" : "secondary"}
                  >
                    {member.role}
                  </Badge>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title="Remove member"
        description={`Remove ${removeTarget?.email || "this user"} from the organization?`}
        confirmLabel="Remove"
        loading={removing}
        onConfirm={handleRemove}
        onCancel={() => setRemoveTarget(null)}
      />
    </div>
  );
}
