"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { PlatformUserItem } from "@/features/tenants/lib/platform-data";

export function PlatformUsersClient({
  initialUsers,
}: {
  initialUsers: PlatformUserItem[];
}) {
  const [query, setQuery] = useState("");

  const filteredUsers = initialUsers.filter((u) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.id.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Global Users</h1>
        <p className="text-sm text-muted-foreground">
          View all registered user accounts and their organization memberships.
        </p>
      </div>

      <Card>
        <CardHeader className="gap-4 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>Registered Users ({filteredUsers.length})</CardTitle>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
            <Input
              placeholder="Search user name or email..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-8"
            />
          </div>
        </CardHeader>
        <CardContent className="divide-y">
          {filteredUsers.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No users match your search.
            </p>
          ) : (
            filteredUsers.map((u) => (
              <div
                key={u.id}
                className="flex flex-col justify-between gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {u.fullName || u.email || u.id}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {u.email || "No email"} · {u.id}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant="secondary">
                    {u.orgCount} {u.orgCount === 1 ? "org" : "orgs"}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    Joined {new Date(u.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
