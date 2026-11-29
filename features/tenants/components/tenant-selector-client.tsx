"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  FolderKanban,
  LogOut,
  Plus,
  Search,
  Shield,
  User,
  Users,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { OrganizationRole, Tenant } from "@/types/database";

export interface WorkspaceCardItem extends Tenant {
  role: OrganizationRole;
  memberCount: number;
  projectCount: number;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function TenantSelectorClient({
  initialTenants,
  userEmail,
  fullName,
  isSuperAdmin,
}: {
  initialTenants: WorkspaceCardItem[];
  userEmail: string;
  fullName: string;
  isSuperAdmin: boolean;
}) {
  const router = useRouter();
  const [tenants, setTenants] = useState<WorkspaceCardItem[]>(initialTenants);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | OrganizationRole>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const adminCount = tenants.filter((t) => t.role === "admin").length;
  const memberCount = tenants.filter((t) => t.role === "member").length;

  const filteredTenants = tenants.filter((t) => {
    if (roleFilter !== "all" && t.role !== roleFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q)
    );
  });

  function handleNameChange(value: string) {
    setName(value);
    const autoSlug = value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    setSlug(autoSlug);
  }

  async function handleCreateTenant(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/tenants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, slug }),
      });

      const payload = await res.json();
      if (!res.ok) {
        setError(payload?.error?.message ?? "Failed to create organization");
        return;
      }

      const created = payload.data as Tenant;
      setTenants((prev) => [
        ...prev,
        { ...created, role: "admin", memberCount: 1, projectCount: 0 },
      ]);
      setName("");
      setSlug("");
      setModalOpen(false);
      router.push(`/workspace/${created.id}`);
      router.refresh();
    } catch {
      setError("Network error while creating organization");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-muted/25">
      <header className="sticky top-0 z-20 border-b border-border/70 bg-background/95 backdrop-blur-xs">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/workspace"
            className="flex items-center gap-2.5 text-sm font-semibold tracking-tight"
          >
            <div className="flex size-7 items-center justify-center rounded-lg bg-primary text-[11px] font-bold text-primary-foreground">
              SW
            </div>
            <span>SaaS Workspace</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {isSuperAdmin && (
              <Link href="/platform">
                <Button variant="outline" size="sm" className="gap-1.5">
                  <Shield className="size-3.5" />
                  <span className="hidden sm:inline">Platform Admin</span>
                </Button>
              </Link>
            )}
            <Link href="/workspace/profile">
              <Button variant="ghost" size="sm" className="gap-1.5">
                <User className="size-3.5" />
                <span className="hidden sm:inline">
                  {fullName || userEmail}
                </span>
              </Button>
            </Link>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={handleSignOut}
              aria-label="Sign out"
            >
              <LogOut className="size-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-semibold tracking-[-0.02em]">
              {fullName ? `Welcome back, ${fullName.split(" ")[0]}` : "Your Workspaces"}
            </h1>
            <p className="text-sm text-muted-foreground">
              Select an organization workspace or create a new isolated tenant.
            </p>
          </div>
          <Button
            size="sm"
            className="gap-1.5 self-start sm:self-auto"
            onClick={() => {
              setError(null);
              setModalOpen(true);
            }}
          >
            <Plus className="size-4" />
            New Organization
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-1">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Total Workspaces
              </CardTitle>
              <Building2 className="size-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold tabular-nums">
                {tenants.length}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-1">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Admin Role
              </CardTitle>
              <Shield className="size-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold tabular-nums">
                {adminCount}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-1">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Member Role
              </CardTitle>
              <Users className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold tabular-nums">
                {memberCount}
              </div>
            </CardContent>
          </Card>
        </div>

        {tenants.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
              <Input
                placeholder="Search organizations..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="bg-background pl-8"
              />
            </div>
            <div className="flex items-center gap-1.5">
              {(["all", "admin", "member"] as const).map((r) => (
                <Button
                  key={r}
                  type="button"
                  size="xs"
                  variant={roleFilter === r ? "default" : "outline"}
                  onClick={() => setRoleFilter(r)}
                >
                  {r === "all" ? "All" : r === "admin" ? "Admin" : "Member"}
                </Button>
              ))}
            </div>
          </div>
        )}

        {filteredTenants.length === 0 ? (
          <Card>
            <CardContent className="py-14 text-center space-y-3">
              <div className="mx-auto flex size-11 items-center justify-center rounded-xl border bg-accent/50 text-primary">
                <Building2 className="size-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium">
                  {tenants.length === 0
                    ? "No organizations yet"
                    : "No organizations match your filter"}
                </p>
                <p className="mx-auto max-w-sm text-xs text-muted-foreground">
                  {tenants.length === 0
                    ? "Create your first organization workspace to start managing projects, tasks, and team chat."
                    : "Try clearing your search or role filter."}
                </p>
              </div>
              {tenants.length === 0 && (
                <Button
                  size="sm"
                  className="gap-1.5"
                  onClick={() => setModalOpen(true)}
                >
                  <Plus className="size-4" />
                  Create Organization
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTenants.map((tenant) => (
              <Link
                key={tenant.id}
                href={`/workspace/${tenant.id}`}
                className="group flex flex-col justify-between rounded-xl border border-border/80 bg-card p-5 shadow-[0_1px_2px_0_rgb(0_0_0_/_0.03)] transition-all duration-150 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent text-xs font-semibold text-accent-foreground">
                        {getInitials(tenant.name)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">
                          {tenant.name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          /{tenant.slug}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant={tenant.role === "admin" ? "default" : "secondary"}
                    >
                      {tenant.role}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Users className="size-3.5" />
                      {tenant.memberCount}{" "}
                      {tenant.memberCount === 1 ? "member" : "members"}
                    </span>
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <FolderKanban className="size-3.5" />
                      {tenant.projectCount}{" "}
                      {tenant.projectCount === 1 ? "project" : "projects"}
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-border/60 pt-3 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <span
                      className={`size-1.5 rounded-full ${
                        tenant.status === "active"
                          ? "bg-emerald-500"
                          : "bg-rose-500"
                      }`}
                    />
                    {tenant.status === "suspended" ? "Suspended" : "Active"}
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-primary transition-transform group-hover:translate-x-0.5">
                    Open <ArrowRight className="size-3" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-org-title"
        >
          <Card className="w-full max-w-md p-6 shadow-xl">
            <CardHeader className="flex flex-row items-start justify-between gap-2 pb-1">
              <div className="space-y-1">
                <CardTitle id="create-org-title" className="text-base">
                  Create Organization
                </CardTitle>
                <CardDescription>
                  Start a new isolated tenant workspace. You will be its Admin.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
              >
                <X className="size-4" />
              </Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateTenant} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="org-name">Organization name</Label>
                  <Input
                    id="org-name"
                    placeholder="Acme Studio"
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    autoFocus
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="org-slug">Workspace handle (slug)</Label>
                  <Input
                    id="org-slug"
                    placeholder="acme-studio"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value.toLowerCase())}
                    required
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Unique handle: <span className="font-mono">@{slug || "acme-studio"}</span>
                  </p>
                </div>

                {error && (
                  <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-400">
                    {error}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setModalOpen(false)}
                    disabled={submitting}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? "Creating..." : "Create Organization"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
