"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MoreVertical, Shield, Trash2, UserPlus, Users, X } from "lucide-react";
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
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ModalDialog } from "@/components/shared/modal-dialog";
import { SearchInput } from "@/components/shared/search-input";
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
  const [removeTarget, setRemoveTarget] = useState<MemberItem | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenuId) return;
    function handleOutside(e: MouseEvent) {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setOpenMenuId(null);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenMenuId(null);
    }
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [openMenuId]);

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

    setEmail("");
    setShowInvite(false);
    toast.success("Member added", `${draftEmail} (${draftRole})`);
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
      router.refresh();
    } catch {
      setMembers((prev) => prev.filter((m) => m.id !== tempId));
      setEmail(draftEmail);
      setShowInvite(true);
      toast.error("Network error", "Could not add member.");
    }
  }

  async function handleRoleChange(member: MemberItem, newRole: OrganizationRole) {
    const previousMembers = members;
    toast.success("Role updated", `${member.email || "Member"} is now ${newRole}`);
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
        toast.error("Could not update role", msg);
        return;
      }

      router.refresh();
    } catch {
      setMembers(previousMembers);
      toast.error("Network error", "Could not update role.");
    }
  }

  async function handleRemove() {
    if (!removeTarget) return;
    const targetUserId = removeTarget.userId;
    const previousMembers = members;

    setRemoveTarget(null);
    toast.success("Member removed");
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
        toast.error("Could not remove member", msg);
        return;
      }
      router.refresh();
    } catch {
      setMembers(previousMembers);
      toast.error("Network error", "Could not remove member.");
    }
  }

  return (
    <div className="space-y-6">

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatCard
          label="Total Members"
          value={members.length}
          icon={Users}
          className="col-span-2 sm:col-span-1"
        />
        <StatCard
          label="Admins"
          value={adminCount}
          icon={Shield}
          iconClassName="text-primary"
        />
        <StatCard label="Members" value={memberCount} icon={Users} />
      </div>

      <Card className="gap-0 p-0">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border/70 px-4 py-3.5 sm:px-5">
          <span className="order-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Roster ({filteredMembers.length})
          </span>
          {canManage && (
            <Button
              size="sm"
              variant={showInvite ? "outline" : "default"}
              className="order-2 gap-1.5 lg:order-3"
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
          <div className="order-3 flex w-full flex-wrap items-center gap-2 lg:order-2 lg:ml-auto lg:w-auto">
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Search members..."
              className="w-full sm:w-52"
            />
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
          </div>
        </div>
        <div ref={menuContainerRef} className="divide-y divide-border/70">
          {filteredMembers.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No members match your filter.
            </p>
          ) : (
            filteredMembers.map((member, index) => {
              const isPendingSync = member.id.startsWith("optimistic-");
              const displayName =
                member.fullName || member.email || member.userId;
              const nextRole: OrganizationRole =
                member.role === "admin" ? "member" : "admin";
              const isMenuOpen = openMenuId === member.id;
              const openUpward = index === filteredMembers.length - 1;

              return (
                <div
                  key={member.id}
                  className="flex items-center justify-between gap-2.5 px-4 py-3 sm:px-5 sm:py-3.5"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-[11px] font-semibold text-secondary-foreground">
                      {getInitials(displayName)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {displayName}
                        {member.userId === currentUserId && (
                          <span className="ml-1.5 text-xs text-muted-foreground">
                            (You)
                          </span>
                        )}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {member.email}
                        {member.createdAt && (
                          <span className="hidden sm:inline">
                            {" "}
                            · Joined{" "}
                            {new Date(member.createdAt).toLocaleDateString()}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                    {canManage && !isPendingSync ? (
                      <>
                        {/* Mobile: role pill + 3-dots menu */}
                        <div className="relative flex items-center gap-1 sm:hidden">
                          <Badge
                            variant={
                              member.role === "admin" ? "default" : "secondary"
                            }
                            className="text-[10px]"
                          >
                            {member.role}
                          </Badge>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Actions for ${displayName}`}
                            aria-expanded={isMenuOpen}
                            onClick={() =>
                              setOpenMenuId(isMenuOpen ? null : member.id)
                            }
                          >
                            <MoreVertical className="size-4 text-muted-foreground" />
                          </Button>

                          {isMenuOpen && (
                            <div
                              role="menu"
                              className={`absolute right-0 z-30 w-40 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg ${
                                openUpward ? "bottom-full mb-1" : "top-full mt-1"
                              }`}
                            >
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  void handleRoleChange(member, nextRole);
                                }}
                                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors hover:bg-muted/70"
                              >
                                <Shield className="size-3.5 text-muted-foreground" />
                                Make {nextRole}
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setRemoveTarget(member);
                                }}
                                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-destructive transition-colors hover:bg-destructive/10"
                              >
                                <Trash2 className="size-3.5" />
                                Remove
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Desktop / Tablet: inline role select + delete */}
                        <div className="hidden items-center gap-2 sm:flex">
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
                        </div>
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

      <ModalDialog
        open={canManage && showInvite}
        title="Add Registered Member"
        onClose={() => setShowInvite(false)}
      >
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
      </ModalDialog>
    </div>
  );
}
