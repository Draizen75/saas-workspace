"use client";

import { useMemo, useState } from "react";
import { UserMinus, UserPlus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { SearchInput } from "@/components/shared/search-input";
import { formatRelativeTime, getInitials } from "@/lib/utils/format";
import type {
  PlatformAvailableUserItem,
  PlatformTenantMemberItem,
} from "@/features/tenants/lib/platform-data";
import type { OrganizationRole } from "@/types/database";

interface PlatformTenantRosterCardProps {
  members: PlatformTenantMemberItem[];
  availableUsers: PlatformAvailableUserItem[];
  adminCount: number;
  addMemberUserId: string;
  addMemberRole: OrganizationRole;
  addingMember: boolean;
  onAddMemberUserIdChange: (value: string) => void;
  onAddMemberRoleChange: (role: OrganizationRole) => void;
  onAddMember: (e: React.FormEvent) => void;
  onRoleChange: (member: PlatformTenantMemberItem, role: OrganizationRole) => void;
  onRequestRemoveMember: (member: PlatformTenantMemberItem) => void;
}

export function PlatformTenantRosterCard({
  members,
  availableUsers,
  adminCount,
  addMemberUserId,
  addMemberRole,
  addingMember,
  onAddMemberUserIdChange,
  onAddMemberRoleChange,
  onAddMember,
  onRoleChange,
  onRequestRemoveMember,
}: PlatformTenantRosterCardProps) {
  const [memberQuery, setMemberQuery] = useState("");
  const [rosterPage, setRosterPage] = useState(1);
  const rosterPageSize = 8;

  const filteredMembers = useMemo(() => {
    const q = memberQuery.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q)
    );
  }, [members, memberQuery]);

  const totalRosterPages = Math.max(
    1,
    Math.ceil(filteredMembers.length / rosterPageSize)
  );
  const safeRosterPage = Math.min(rosterPage, totalRosterPages);
  const paginatedMembers = filteredMembers.slice(
    (safeRosterPage - 1) * rosterPageSize,
    safeRosterPage * rosterPageSize
  );

  return (
    <Card className="gap-0 overflow-hidden p-0">
      <div className="flex flex-col gap-3 border-b border-border/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base">
            Organization Roster ({members.length})
          </CardTitle>
          <CardDescription className="text-xs">
            {adminCount} {adminCount === 1 ? "admin" : "admins"} ·{" "}
            {members.length - adminCount}{" "}
            {members.length - adminCount === 1 ? "member" : "members"}
          </CardDescription>
        </div>
        {members.length > 4 && (
          <SearchInput
            value={memberQuery}
            onChange={(val) => {
              setMemberQuery(val);
              setRosterPage(1);
            }}
            placeholder="Filter members..."
            className="w-full sm:w-48"
          />
        )}
      </div>

      <CardContent className="p-0">
        {availableUsers.length > 0 && (
          <form
            onSubmit={onAddMember}
            className="flex flex-col gap-2 border-b border-border/60 bg-muted/15 px-5 py-3 sm:flex-row sm:items-center"
          >
            <div className="min-w-0 flex-1">
              <Select
                value={addMemberUserId}
                onValueChange={(val) => {
                  if (val) onAddMemberUserIdChange(val);
                }}
              >
                <SelectTrigger
                  aria-label="Select user to add"
                  className="h-8 w-full min-w-0 text-xs"
                >
                  <SelectValue>
                    {(() => {
                      const chosen = availableUsers.find(
                        (u) => u.id === addMemberUserId
                      );
                      return chosen
                        ? `${chosen.fullName || chosen.email} (${chosen.email})`
                        : "Add existing user to organization...";
                    })()}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {availableUsers.map((u) => (
                    <SelectItem key={u.id} value={u.id} className="text-xs">
                      {u.fullName || u.email} ({u.email})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Select
                value={addMemberRole}
                onValueChange={(val) => {
                  if (val) onAddMemberRoleChange(val as OrganizationRole);
                }}
              >
                <SelectTrigger
                  aria-label="Role for new member"
                  className="h-8 flex-1 text-xs sm:w-24 sm:flex-none"
                >
                  <SelectValue>{addMemberRole}</SelectValue>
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
                disabled={!addMemberUserId || addingMember}
                className="shrink-0 gap-1.5"
              >
                <UserPlus className="size-3.5" />
                {addingMember ? "Adding..." : "Add"}
              </Button>
            </div>
          </form>
        )}

        {filteredMembers.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-1.5 px-6 py-10 text-center">
            <div className="flex size-9 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Users className="size-4" />
            </div>
            <p className="text-sm font-medium">
              {members.length === 0
                ? "No members yet"
                : "No members match your filter"}
            </p>
            <p className="text-xs text-muted-foreground">
              {members.length === 0
                ? "Users who join this organization will appear here."
                : "Try a different name, email, or role."}
            </p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-border/70">
              {paginatedMembers.map((m) => {
                const displayName = m.fullName || m.email || m.userId;
                const isOnlyAdmin = m.role === "admin" && adminCount <= 1;
                return (
                  <div
                    key={m.id}
                    className="flex flex-col justify-between gap-2.5 px-5 py-3 transition-colors hover:bg-muted/25 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-[11px] font-semibold text-secondary-foreground">
                        {getInitials(displayName)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {displayName}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {m.email ? `${m.email} · ` : ""}
                          Joined {formatRelativeTime(m.createdAt)}
                        </p>
                      </div>
                    </div>

                    <div className="flex w-full items-center justify-end gap-2 sm:w-auto sm:shrink-0">
                      <Select
                        value={m.role}
                        disabled={isOnlyAdmin}
                        onValueChange={(val) => {
                          if (val) {
                            onRoleChange(m, val as OrganizationRole);
                          }
                        }}
                      >
                        <SelectTrigger
                          aria-label={`Role for ${displayName}`}
                          title={
                            isOnlyAdmin
                              ? "Organization must retain at least one admin"
                              : "Change member role"
                          }
                          className="h-7 w-24 rounded-md px-2.5 text-xs font-medium"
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
                        disabled={isOnlyAdmin}
                        title={
                          isOnlyAdmin
                            ? "Cannot remove the last admin"
                            : "Remove member"
                        }
                        aria-label={`Remove ${displayName}`}
                        onClick={() => onRequestRemoveMember(m)}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <UserMinus className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
            <PaginationControls
              currentPage={safeRosterPage}
              totalItems={filteredMembers.length}
              pageSize={rosterPageSize}
              onPageChange={setRosterPage}
              itemLabel="members"
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}
