"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, LogOut, MailCheck, ShieldAlert } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BrandLogo } from "@/components/shared/brand-logo";
import { useToast } from "@/components/shared/toast-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface InviteAcceptClientProps {
  token: string;
  userEmail: string | null;
}

export function InviteAcceptClient({
  token,
  userEmail,
}: InviteAcceptClientProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [acceptedOrg, setAcceptedOrg] = useState<{
    tenant_id: string;
    tenant_name: string;
    role: string;
  } | null>(null);

  const trimmedToken = token.trim();
  const nextPath = `/invite?token=${encodeURIComponent(trimmedToken)}`;

  async function handleAccept() {
    if (!trimmedToken) {
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/invitations/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: trimmedToken }),
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        const message =
          typeof payload?.error === "string"
            ? payload.error
            : payload?.error?.message ??
              "Unable to accept this invitation link.";
        setErrorMessage(message);
        return;
      }

      const result = payload.data as {
        tenant_id: string;
        tenant_name: string;
        role: string;
      };

      setAcceptedOrg(result);
      toast.success(
        `Joined ${result.tenant_name}`,
        `You now have ${result.role} access to this workspace.`,
      );
      router.push(`/workspace/${result.tenant_id}`);
      router.refresh();
    } catch {
      setErrorMessage("Network error while accepting invitation.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSwitchAccount() {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push(`/login?next=${encodeURIComponent(nextPath)}`);
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <BrandLogo size={28} />
            <span className="text-base font-semibold tracking-tight text-foreground">
              SaaS Workspace
            </span>
          </Link>
        </div>

        <Card>
          <CardHeader className="space-y-1.5 text-center">
            <div className="mx-auto mb-1 flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
              {acceptedOrg ? (
                <CheckCircle2 className="h-5 w-5" />
              ) : !trimmedToken ? (
                <ShieldAlert className="h-5 w-5 text-destructive" />
              ) : (
                <MailCheck className="h-5 w-5" />
              )}
            </div>
            <CardTitle className="text-xl">
              {acceptedOrg
                ? "Invitation accepted"
                : !trimmedToken
                  ? "Invalid invitation link"
                  : "Workspace invitation"}
            </CardTitle>
            <CardDescription>
              {acceptedOrg
                ? `Redirecting you to ${acceptedOrg.tenant_name}...`
                : !trimmedToken
                  ? "This invitation link is missing a token. Ask your workspace admin for a new invite link."
                  : userEmail
                    ? "Confirm below to join this organization with your signed-in account."
                    : "Sign in or create an account with your invited email address to join this organization."}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {!trimmedToken ? (
              <Link
                href="/workspace"
                className={buttonVariants({ className: "w-full" })}
              >
                Go to Workspaces
              </Link>
            ) : acceptedOrg ? (
              <Link
                href={`/workspace/${acceptedOrg.tenant_id}`}
                className={buttonVariants({ className: "w-full" })}
              >
                Open {acceptedOrg.tenant_name}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            ) : !userEmail ? (
              <div className="space-y-3">
                <Link
                  href={`/register?next=${encodeURIComponent(nextPath)}`}
                  className={buttonVariants({ className: "w-full" })}
                >
                  Create account &amp; accept
                </Link>
                <Link
                  href={`/login?next=${encodeURIComponent(nextPath)}`}
                  className={buttonVariants({
                    variant: "outline",
                    className: "w-full",
                  })}
                >
                  Sign in with existing account
                </Link>
                <p className="text-center text-xs text-muted-foreground">
                  Make sure you sign up or sign in using the exact email address
                  that received this invite.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-sm">
                  <p className="text-xs font-medium text-muted-foreground">
                    Signed in as
                  </p>
                  <p className="truncate font-medium text-foreground">
                    {userEmail}
                  </p>
                </div>

                {errorMessage && (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
                    {errorMessage}
                  </div>
                )}

                <Button
                  type="button"
                  onClick={handleAccept}
                  disabled={submitting}
                  className="w-full"
                >
                  {submitting ? "Joining workspace..." : "Accept invitation"}
                </Button>

                <div className="flex flex-col items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    disabled={signingOut}
                    onClick={() => void handleSwitchAccount()}
                    className="gap-1.5 text-muted-foreground hover:text-foreground"
                  >
                    <LogOut className="size-3.5" />
                    {signingOut
                      ? "Signing out..."
                      : "Sign out & use a different account"}
                  </Button>
                  <Link
                    href="/workspace"
                    className="text-xs text-muted-foreground hover:text-foreground hover:underline"
                  >
                    Back to Workspaces
                  </Link>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
