"use client";

import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface PlatformTenantMetadataCardProps {
  name: string;
  slug: string;
  isDirty: boolean;
  saving: boolean;
  onNameChange: (value: string) => void;
  onSlugChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onReset: () => void;
}

export function PlatformTenantMetadataCard({
  name,
  slug,
  isDirty,
  saving,
  onNameChange,
  onSlugChange,
  onSubmit,
  onReset,
}: PlatformTenantMetadataCardProps) {
  return (
    <Card className="flex flex-col">
      <CardHeader>
        <CardTitle>Organization Metadata</CardTitle>
        <CardDescription>
          Update the organization name or workspace URL handle.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex-1">
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="platform-tenant-name">Organization name</Label>
            <Input
              id="platform-tenant-name"
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="platform-tenant-slug">
              Workspace handle (slug)
            </Label>
            <div className="relative flex items-center">
              <span className="pointer-events-none absolute left-3 font-mono text-xs text-muted-foreground">
                /
              </span>
              <Input
                id="platform-tenant-slug"
                value={slug}
                onChange={(e) => onSlugChange(e.target.value.toLowerCase())}
                className="pl-6 font-mono text-sm"
                required
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              Lowercase letters, numbers, and hyphens only.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              type="submit"
              disabled={!isDirty || saving}
              className="w-full sm:w-auto"
            >
              {saving ? "Saving..." : "Save changes"}
            </Button>
            {isDirty && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={saving}
                onClick={onReset}
                className="gap-1.5 text-muted-foreground"
              >
                <RotateCcw className="size-3.5" />
                Reset
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
