"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, LogOut, Plus, Shield, User } from "lucide-react";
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

interface TenantItem extends Tenant {
  role: OrganizationRole;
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
  isSuperAdmin,
}: {
  initialTenants: TenantItem[];
  userEmail: string;
  isSuperAdmin: boolean;
}) {
  const router = useRouter();
  const [tenants, setTenants] = useState<TenantItem[]>(initialTenants);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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
      setTenants((prev) => [...prev, { ...created, role: "admin" }]);
      setName("");
      setSlug("");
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
                  Platform Admin
                </Button>
              </Link>
            )}
            <Link href="/workspace/profile">
              <Button variant="ghost" size="sm" className="gap-1.5">
                <User className="size-3.5" />
                <span className="hidden sm:inline">{userEmail}</span>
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

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <div>
              <h1 className="text-2xl font-semibold tracking-[-0.02em]">
                Organizations
              </h1>
              <p className="text-sm text-muted-foreground">
                Select an organization workspace or create a new isolated tenant.
              </p>
            </div>

            {tenants.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center space-y-2">
                  <div className="mx-auto flex size-10 items-center justify-center rounded-xl border bg-muted/40">
                    <Building2 className="size-5 text-muted-foreground" />
                  </div>
                  <p className="text-sm font-medium">No organizations yet</p>
                  <p className="mx-auto max-w-xs text-xs text-muted-foreground">
                    Create your first organization on the right, or ask an
                    organization admin to add your email.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {tenants.map((tenant) => (
                  <Link
                    key={tenant.id}
                    href={`/workspace/${tenant.id}`}
                    className="group flex flex-col justify-between rounded-xl border border-border/80 bg-card p-5 shadow-[0_1px_2px_0_rgb(0_0_0_/_0.03)] transition-all hover:border-foreground/30 hover:shadow-[0_4px_12px_rgb(0_0_0_/_0.04)]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-semibold text-foreground">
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
                        variant={
                          tenant.role === "admin" ? "default" : "secondary"
                        }
                      >
                        {tenant.role}
                      </Badge>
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
                      <span className="inline-flex items-center gap-1 font-medium text-muted-foreground transition-colors group-hover:text-foreground">
                        Open <ArrowRight className="size-3" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div>
            <Card className="sticky top-20">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Plus className="size-4" />
                  New Organization
                </CardTitle>
                <CardDescription>
                  Create an isolated tenant workspace. You will be assigned as
                  its Admin.
                </CardDescription>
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
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="org-slug">URL slug</Label>
                    <Input
                      id="org-slug"
                      placeholder="acme-studio"
                      value={slug}
                      onChange={(e) => setSlug(e.target.value.toLowerCase())}
                      required
                    />
                  </div>

                  {error && (
                    <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-400">
                      {error}
                    </div>
                  )}

                  <Button type="submit" className="w-full" disabled={submitting}>
                    {submitting ? "Creating..." : "Create Organization"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
