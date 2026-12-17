"use client";

import { Check, Clock, Copy, Link2 } from "lucide-react";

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
import { PaginationControls } from "@/components/shared/pagination-controls";
import { useToast } from "@/components/shared/toast-provider";
import Link from "next/link";
import type {
  OrganizationRole,
  SubscriptionPlan,
  TenantStatus,
} from "@/types/database";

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

export interface PendingInvitationItem {
  id: string;
  email: string;
  role_name: OrganizationRole;
  expires_at: string;
  accepted_at?: string | null;
  revoked_at?: string | null;
  created_at: string;
}

type InvitationStatus = "pending" | "accepted" | "revoked" | "expired";

function getInvitationStatus(invite: PendingInvitationItem): InvitationStatus {
  if (invite.accepted_at) return "accepted";
  if (invite.revoked_at) return "revoked";
  if (new Date(invite.expires_at).getTime() <= Date.now()) return "expired";
  return "pending";
}

export function MembersClient({
  tenantId,
  tenantStatus,
  plan = "free",
  currentUserId,
  currentRole,
  initialMembers,
  initialInvitations = [],
}: {
  tenantId: string;
  tenantStatus: TenantStatus;
  plan?: SubscriptionPlan;
  currentUserId: string;
  currentRole: OrganizationRole;
  initialMembers: MemberItem[];
  initialInvitations?: PendingInvitationItem[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [members, setMembers] = useState<MemberItem[]>(initialMembers);
  const [invitations, setInvitations] =
    useState<PendingInvitationItem[]>(initialInvitations);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | OrganizationRole>("all");
  const [rosterPage, setRosterPage] = useState(1);
  const rosterPageSize = 10;
  const [inviteFilter, setInviteFilter] = useState<"pending" | "accepted" | "all">("pending");
  const [showAllInvites, setShowAllInvites] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<OrganizationRole>("member");
  const [creatingInviteLink, setCreatingInviteLink] = useState(false);
  const [generatedInviteUrl, setGeneratedInviteUrl] = useState<string | null>(
    null,
  );
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<MemberItem | null>(null);
  const [revokeTarget, setRevokeTarget] =
    useState<PendingInvitationItem | null>(null);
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

  async function handleCreateInviteLink(
    targetEmail: string,
    targetRole: OrganizationRole,
  ) {
    const cleanEmail = targetEmail.trim().toLowerCase();
    if (!cleanEmail) return;

    setCreatingInviteLink(true);
    setCopiedInvite(false);
    try {
      const res = await fetch(`/api/tenants/${tenantId}/invitations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail, role: targetRole }),
      });

      const payload = await res.json();
      if (!res.ok) {
        const msg =
          typeof payload?.error === "string"
            ? payload.error
            : payload?.error?.message ?? "Failed to create invitation link";
        toast.error("Could not create invite link", msg);
        return;
      }

      const { invitation, inviteUrl } = payload.data as {
        invitation: PendingInvitationItem;
        inviteUrl: string;
      };

      setGeneratedInviteUrl(inviteUrl);
      if (!showInvite) {
        try {
          await navigator.clipboard.writeText(inviteUrl);
          setCopiedInvite(true);
        } catch {
          // Clipboard may be blocked; banner below still displays the link
        }
      }
      setInvitations((prev) => [
        invitation,
        ...prev.filter(
          (item) =>
            !(
              item.email.toLowerCase() === invitation.email.toLowerCase() &&
              getInvitationStatus(item) === "pending"
            ),
        ),
      ]);
      toast.success(
        "Invite link ready",
        `Share the signed link with ${cleanEmail}.`,
      );
      router.refresh();
    } catch {
      toast.error("Network error", "Failed to create invitation link.");
    } finally {
      setCreatingInviteLink(false);
    }
  }

  async function handleCopyInviteUrl() {
    if (!generatedInviteUrl) return;
    try {
      await navigator.clipboard.writeText(generatedInviteUrl);
      setCopiedInvite(true);
      toast.success("Copied", "Invitation link copied to clipboard.");
    } catch {
      toast.error("Copy failed", "Select and copy the invitation link manually.");
    }
  }

  async function handleRevokeInvitation() {
    if (!revokeTarget) return;
    const target = revokeTarget;
    const previous = invitations;
    setRevokeTarget(null);
    setInvitations((prev) => prev.filter((item) => item.id !== target.id));

    try {
      const res = await fetch(
        `/api/tenants/${tenantId}/invitations/${target.id}`,
        { method: "DELETE" },
      );
      if (!res.ok) {
        setInvitations(previous);
        const payload = await res.json().catch(() => ({}));
        toast.error(
          "Could not revoke invitation",
          typeof payload?.error === "string"
            ? payload.error
            : payload?.error?.message ?? "Request failed",
        );
        return;
      }
      toast.success("Invitation revoked", `Revoked invite for ${target.email}.`);
      router.refresh();
    } catch {
      setInvitations(previous);
      toast.error("Network error", "Failed to revoke invitation.");
    }
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    const draftEmail = email.trim();
    const draftRole = inviteRole;
    if (!draftEmail) return;
    const tempId = `optimistic-${crypto.randomUUID()}`;

    setGeneratedInviteUrl(null);

    try {
      const res = await fetch(`/api/tenants/${tenantId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: draftEmail, role: draftRole }),
      });

      const payload = await res.json();
      if (!res.ok) {
        if (res.status === 404) {
          setEmail("");
          setShowInvite(false);
          await handleCreateInviteLink(draftEmail, draftRole);
          return;
        }

        const msg = payload?.error?.message ?? "Failed to add member";
        toast.error("Could not add member", msg);
        return;
      }

      setEmail("");
      setShowInvite(false);
      toast.success("Member added", `${draftEmail} (${draftRole})`);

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

      toast.success("Role updated", `${member.email || "Member"} is now ${newRole}`);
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
      toast.success("Member removed");
      router.refresh();
    } catch {
      setMembers(previousMembers);
      toast.error("Network error", "Could not remove member.");
    }
  }

  const isOverFreeMembers = plan === "free" && members.length > 5;

  return (
    <div className="space-y-6">
      {isOverFreeMembers && (
        <div className="flex flex-col gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs sm:flex-row sm:items-center sm:justify-between">
          <p className="text-foreground">
            <span className="font-semibold">
              {members.length} members (Free limit: 5).
            </span>{" "}
            Remove {members.length - 5} member
            {members.length - 5 === 1 ? "" : "s"} you no longer need—or upgrade
            to Pro—to unlock task editing.
          </p>
          <Link
            href={`/workspace/${tenantId}/settings`}
            className="shrink-0 font-semibold text-primary hover:underline"
          >
            Upgrade in Settings →
          </Link>
        </div>
      )}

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
            (() => {
              const totalPages = Math.max(
                1,
                Math.ceil(filteredMembers.length / rosterPageSize)
              );
              const safePage = Math.min(rosterPage, totalPages);
              const pagedMembers = filteredMembers.slice(
                (safePage - 1) * rosterPageSize,
                safePage * rosterPageSize
              );
              return pagedMembers.map((member, index) => {
                const isPendingSync = member.id.startsWith("optimistic-");
                const displayName =
                  member.fullName || member.email || member.userId;
                const nextRole: OrganizationRole =
                  member.role === "admin" ? "member" : "admin";
                const isMenuOpen = openMenuId === member.id;
                const openUpward = index === pagedMembers.length - 1;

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
              });
            })()
          )}
        </div>
        <PaginationControls
          currentPage={rosterPage}
          totalItems={filteredMembers.length}
          pageSize={rosterPageSize}
          onPageChange={setRosterPage}
          itemLabel="members"
        />
      </Card>

      {currentRole === "admin" && invitations.length > 0 && (() => {
        const pendingCount = invitations.filter(
          (i) => getInvitationStatus(i) === "pending",
        ).length;
        const acceptedCount = invitations.filter(
          (i) => getInvitationStatus(i) === "accepted",
        ).length;

        const filteredInvitations = invitations.filter((invite) => {
          const status = getInvitationStatus(invite);
          if (inviteFilter === "pending") return status === "pending";
          if (inviteFilter === "accepted") return status === "accepted";
          return true;
        });

        const visibleInvitations = showAllInvites
          ? filteredInvitations
          : filteredInvitations.slice(0, 5);

        return (
          <Card className="gap-0 overflow-hidden p-0">
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border/70 px-4 py-3.5 sm:px-5">
              <div className="flex items-center gap-2">
                <Link2 className="size-4 text-muted-foreground" />
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Invitations ({invitations.length})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: "pending", label: `Pending (${pendingCount})` },
                    { key: "accepted", label: `Accepted (${acceptedCount})` },
                    { key: "all", label: `All (${invitations.length})` },
                  ] as const
                ).map((tab) => (
                  <Button
                    key={tab.key}
                    type="button"
                    size="xs"
                    variant={inviteFilter === tab.key ? "default" : "outline"}
                    onClick={() => {
                      setInviteFilter(tab.key);
                      setShowAllInvites(false);
                    }}
                  >
                    {tab.label}
                  </Button>
                ))}
              </div>
            </div>
            <div className="divide-y divide-border/70">
              {generatedInviteUrl && !showInvite && (
                <div className="space-y-2 bg-muted/35 px-4 py-3 sm:px-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-foreground">
                      Signed invite link (expires in 7 days)
                    </p>
                    <button
                      type="button"
                      onClick={() => setGeneratedInviteUrl(null)}
                      aria-label="Dismiss invite link"
                      className="text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <Input
                      readOnly
                      value={generatedInviteUrl}
                      onFocus={(e) => e.currentTarget.select()}
                      className="h-8 font-mono text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleCopyInviteUrl()}
                      className="w-full shrink-0 gap-1.5 sm:w-auto"
                    >
                      {copiedInvite ? (
                        <>
                          <Check className="size-3.5 text-emerald-500" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="size-3.5" />
                          Copy link
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              )}
              {filteredInvitations.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-muted-foreground sm:px-5">
                  No {inviteFilter === "all" ? "" : `${inviteFilter} `}invitations found.
                </div>
              ) : (
                <>
                  {visibleInvitations.map((invite) => {
                    const status = getInvitationStatus(invite);
                    return (
                      <div
                        key={invite.id}
                        className="flex items-center justify-between gap-2.5 px-4 py-3 sm:px-5 sm:py-3.5"
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="truncate text-sm font-medium text-foreground">
                            {invite.email}
                          </p>
                          <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                            <span className="capitalize">{invite.role_name}</span>
                            <span>·</span>
                            <Clock className="size-3 shrink-0" />
                            <span className="truncate">
                              {status === "accepted" && invite.accepted_at
                                ? `Accepted ${new Date(invite.accepted_at).toLocaleDateString()}`
                                : status === "expired"
                                  ? `Expired ${new Date(invite.expires_at).toLocaleDateString()}`
                                  : `Expires ${new Date(invite.expires_at).toLocaleDateString()}`}
                            </span>
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                          {status === "accepted" && (
                            <Badge className="gap-1 border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                              <Check className="size-3" />
                              Accepted
                            </Badge>
                          )}
                          {status === "pending" && !canManage && (
                            <Badge variant="outline">Pending</Badge>
                          )}
                          {status === "expired" && (
                            <Badge variant="outline" className="text-muted-foreground">
                              Expired
                            </Badge>
                          )}
                          {canManage && status === "pending" && (
                            <>
                              <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                onClick={() =>
                                  void handleCreateInviteLink(
                                    invite.email,
                                    invite.role_name,
                                  )
                                }
                                disabled={creatingInviteLink}
                              >
                                <Link2 className="mr-1 size-3" />
                                <span className="hidden sm:inline">New link</span>
                                <span className="sm:hidden">Link</span>
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => setRevokeTarget(invite)}
                                aria-label={`Revoke invite for ${invite.email}`}
                              >
                                <Trash2 className="size-3.5 text-destructive" />
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {filteredInvitations.length > 5 && (
                    <div className="px-5 py-2.5 text-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => setShowAllInvites((prev) => !prev)}
                      >
                        {showAllInvites
                          ? "Show fewer"
                          : `Show ${filteredInvitations.length - 5} more`}
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
          </Card>
        );
      })()}

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title="Remove member"
        description={`Remove ${removeTarget?.email || "this user"} from the organization?`}
        confirmLabel="Remove"
        onConfirm={handleRemove}
        onCancel={() => setRemoveTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        title="Revoke invitation"
        description={`Revoke the pending invite link for ${revokeTarget?.email || "this email"}?`}
        confirmLabel="Revoke"
        onConfirm={handleRevokeInvitation}
        onCancel={() => setRevokeTarget(null)}
      />

      <ModalDialog
        open={canManage && showInvite}
        title="Invite or Add Member"
        onClose={() => {
          setShowInvite(false);
          setGeneratedInviteUrl(null);
        }}
      >
        <form onSubmit={handleInvite} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="invite-email">Email address</Label>
            <Input
              id="invite-email"
              type="email"
              placeholder="teammate@company.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setGeneratedInviteUrl(null);
              }}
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

          {generatedInviteUrl && (
            <div className="space-y-2 rounded-lg border border-border bg-muted/40 p-3">
              <p className="text-xs font-medium text-foreground">
                Signed invite link (expires in 7 days)
              </p>
              <div className="flex items-center gap-2">
                <Input
                  readOnly
                  value={generatedInviteUrl}
                  aria-label="Generated invitation link"
                  className="h-8 text-xs font-mono"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyInviteUrl}
                  className="shrink-0"
                >
                  {copiedInvite ? (
                    <>
                      <Check className="mr-1.5 size-3.5 text-emerald-500" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="mr-1.5 size-3.5" />
                      Copy
                    </>
                  )}
                </Button>
              </div>
              <p className="text-[11px] text-muted-foreground">
                If they don&apos;t have an account yet, opening this link lets
                them register and automatically join this workspace.
              </p>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setShowInvite(false);
                setGeneratedInviteUrl(null);
              }}
            >
              Close
            </Button>
            <Button type="submit" disabled={!email.trim() || creatingInviteLink}>
              {creatingInviteLink ? "Generating invite..." : "Add / Invite Member"}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
