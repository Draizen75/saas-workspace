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
  Shield,
  Sparkles,
  User,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { BrandLogo } from "@/components/shared/brand-logo";
import { StatCard } from "@/components/shared/stat-card";
import { ModalDialog } from "@/components/shared/modal-dialog";
import { SearchInput } from "@/components/shared/search-input";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { getInitials } from "@/lib/utils/format";
import { getTenantPlan } from "@/lib/billing/plans";
import type { OrganizationRole, Tenant } from "@/types/database";

export interface WorkspaceCardItem extends Tenant {
  role: OrganizationRole;
  memberCount: number;
  projectCount: number;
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
  const [page, setPage] = useState(1);
  const pageSize = 9;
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
            <BrandLogo size={28} />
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

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          <StatCard
            label="Total Workspaces"
            value={tenants.length}
            icon={Building2}
            iconClassName="text-primary"
          />
          <StatCard
            label="Admin Role"
            value={adminCount}
            icon={Shield}
            iconClassName="text-primary"
          />
          <StatCard
            label="Member Role"
            value={memberCount}
            icon={Users}
          />
        </div>

        {tenants.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Search organizations..."
            />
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
          <EmptyState
            icon={Building2}
            title={
              tenants.length === 0
                ? "No organizations yet"
                : "No organizations match your filter"
            }
            description={
              tenants.length === 0
                ? "Create your first organization workspace to start managing projects, tasks, and team chat."
                : "Try clearing your search or role filter."
            }
            action={
              tenants.length === 0 ? (
                <Button
                  size="sm"
                  className="gap-1.5"
                  onClick={() => setModalOpen(true)}
                >
                  <Plus className="size-4" />
                  Create Organization
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {(() => {
                const totalPages = Math.max(
                  1,
                  Math.ceil(filteredTenants.length / pageSize)
                );
                const safePage = Math.min(page, totalPages);
                return filteredTenants.slice(
                  (safePage - 1) * pageSize,
                  safePage * pageSize
                );
              })().map((tenant) => (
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
                    <div className="flex shrink-0 items-center gap-1.5">
                      {getTenantPlan(tenant) === "pro" && (
                        <Badge variant="default" className="gap-1">
                          <Sparkles className="size-2.5" />
                          Pro
                        </Badge>
                      )}
                      <Badge
                        variant={tenant.role === "admin" ? "default" : "secondary"}
                      >
                        {tenant.role}
                      </Badge>
                    </div>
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
            <div className="rounded-xl border border-border/80 bg-card">
              <PaginationControls
                currentPage={page}
                totalItems={filteredTenants.length}
                pageSize={pageSize}
                onPageChange={setPage}
                itemLabel="organizations"
                className="border-t-0"
              />
            </div>
          </>
        )}
      </main>

      <ModalDialog
        open={modalOpen}
        title="Create Organization"
        description="Start a new isolated tenant workspace. You will be its Admin."
        onClose={() => setModalOpen(false)}
      >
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
              Unique handle:{" "}
              <span className="font-mono">@{slug || "acme-studio"}</span>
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
      </ModalDialog>
    </div>
  );
}
