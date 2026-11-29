"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Shield } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { useToast } from "@/components/shared/toast-provider";
import type { PlatformUserItem } from "@/features/tenants/lib/platform-data";

export function PlatformUsersClient({
  initialUsers,
  currentUserId,
}: {
  initialUsers: PlatformUserItem[];
  currentUserId: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [users, setUsers] = useState<PlatformUserItem[]>(initialUsers);
  const [query, setQuery] = useState("");
  const [target, setTarget] = useState<{
    user: PlatformUserItem;
    grant: boolean;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filteredUsers = users.filter((u) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.id.toLowerCase().includes(q)
    );
  });

  async function handleConfirmRoleChange() {
    if (!target) return;
    const { user: targetUser, grant } = target;
    const previousUsers = users;

    setError(null);
    setTarget(null);
    setUsers((prev) =>
      prev.map((u) =>
        u.id === targetUser.id ? { ...u, isSuperAdmin: grant } : u
      )
    );

    try {
      const res = await fetch(`/api/platform/users/${targetUser.id}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isSuperAdmin: grant }),
      });

      const payload = await res.json();
      if (!res.ok) {
        const msg = payload?.error?.message ?? "Failed to update platform role";
        setUsers(previousUsers);
        setError(msg);
        toast.error("Could not update role", msg);
        return;
      }

      setUsers((prev) =>
        prev.map((u) =>
          u.id === targetUser.id
            ? { ...u, isSuperAdmin: Boolean(payload.data?.is_super_admin) }
            : u
        )
      );
      toast.success(
        grant ? "Super Admin granted" : "Super Admin revoked",
        targetUser.email || targetUser.id
      );
      router.refresh();
    } catch {
      setUsers(previousUsers);
      setError("Network error while updating platform role");
      toast.error("Network error", "Could not update platform role.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Global Users</h1>
        <p className="text-sm text-muted-foreground">
          View all registered user accounts, organization counts, and platform Super Admin privileges.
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
            Registered Users ({filteredUsers.length})
          </span>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
            <Input
              placeholder="Search user name or email..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-8"
            />
          </div>
        </div>
        <div className="divide-y divide-border/70">
          {filteredUsers.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No users match your search.
            </p>
          ) : (
            filteredUsers.map((u) => {
              const displayName = u.fullName || u.email || u.id;
              return (
                <div
                  key={u.id}
                  className="flex flex-col justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-muted/25 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-[11px] font-semibold text-secondary-foreground">
                      {displayName.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-medium">
                          {displayName}
                        </p>
                        {u.id === currentUserId && (
                          <span className="text-xs text-muted-foreground">
                            (You)
                          </span>
                        )}
                        {u.isSuperAdmin && (
                          <Badge className="gap-1">
                            <Shield className="size-3" />
                            super_admin
                          </Badge>
                        )}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {u.email || "No email"} · Joined{" "}
                        {new Date(u.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0 pl-11 sm:pl-0">
                    <Badge variant="secondary" className="tabular-nums">
                      {u.orgCount} {u.orgCount === 1 ? "org" : "orgs"}
                    </Badge>
                    <Button
                      variant={u.isSuperAdmin ? "outline" : "secondary"}
                      size="xs"
                      onClick={() =>
                        setTarget({ user: u, grant: !u.isSuperAdmin })
                      }
                    >
                      {u.isSuperAdmin
                        ? "Revoke Super Admin"
                        : "Make Super Admin"}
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
          target?.grant
            ? "Grant Super Admin privileges"
            : "Revoke Super Admin privileges"
        }
        description={
          target?.grant
            ? `Grant platform-wide Super Admin access to ${target.user.email || target.user.id}? They will be able to manage and suspend all tenants.`
            : `Revoke Super Admin access from ${target?.user.email || target?.user.id}?`
        }
        confirmLabel={target?.grant ? "Grant Super Admin" : "Revoke"}
        onConfirm={handleConfirmRoleChange}
        onCancel={() => setTarget(null)}
      />
    </div>
  );
}
