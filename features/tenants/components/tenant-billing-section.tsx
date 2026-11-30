"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  Check,
  Clock,
  CreditCard,
  ExternalLink,
  QrCode,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ModalDialog } from "@/components/shared/modal-dialog";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { useToast } from "@/components/shared/toast-provider";
import {
  DEFAULT_PLATFORM_BILLING_SETTINGS,
  getPaymentMethodLabel,
  getTenantPlan,
  type ManualPaymentMethod,
  PAYMENT_METHOD_LABELS,
  PLAN_CONFIG,
} from "@/lib/billing/plans";
import type {
  OrganizationRole,
  PaymentRequest,
  PlatformBillingSettings,
  Tenant,
} from "@/types/database";

function PaymentQrGraphic({
  slug,
  settings,
}: {
  slug: string;
  settings: PlatformBillingSettings;
}) {
  // Deterministic 7x7 finder-style QR visual fallback when no custom QR image is set
  const cells = [
    1, 1, 1, 0, 1, 1, 1,
    1, 0, 1, 1, 1, 0, 1,
    1, 1, 1, 0, 1, 1, 1,
    0, 1, 0, 1, 0, 1, 0,
    1, 1, 1, 1, 0, 1, 1,
    1, 0, 1, 0, 1, 0, 1,
    1, 1, 1, 0, 1, 1, 1,
  ];
  const seed = slug
    .split("")
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-white p-4 text-zinc-900 shadow-xs">
      {settings.qr_image_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={settings.qr_image_url}
          alt={`${settings.account_name} payment QR code`}
          className="size-40 rounded-lg object-contain"
        />
      ) : (
        <svg
          viewBox="0 0 90 90"
          className="size-32"
          role="img"
          aria-label="Manual QR payment code"
        >
          <rect width="90" height="90" fill="#ffffff" rx="6" />
          {cells.map((filled, idx) => {
            const row = Math.floor(idx / 7);
            const col = idx % 7;
            const isFinder =
              (row < 3 && col < 3) ||
              (row < 3 && col > 3) ||
              (row > 3 && col < 3);
            const active = isFinder
              ? filled === 1
              : (filled + seed + idx) % 2 === 0;
            if (!active) return null;
            return (
              <rect
                key={idx}
                x={8 + col * 10.5}
                y={8 + row * 10.5}
                width="9"
                height="9"
                rx="1.5"
                fill="#111827"
              />
            );
          })}
        </svg>
      )}
      <div className="text-center">
        <p className="text-xs font-semibold text-zinc-900">
          {settings.account_name}
        </p>
        {settings.account_number && (
          <p className="font-mono text-[11px] text-zinc-700">
            {settings.account_number}
          </p>
        )}
        <p className="font-mono text-[11px] text-zinc-600">
          {settings.pro_price_label} · PRO-{slug.toUpperCase()}
        </p>
      </div>
    </div>
  );
}

export function TenantBillingSection({
  tenant,
  role,
  memberCount,
  projectCount,
  initialPaymentRequests = [],
  billingSettings = DEFAULT_PLATFORM_BILLING_SETTINGS,
}: {
  tenant: Tenant;
  role: OrganizationRole;
  memberCount: number;
  projectCount: number;
  initialPaymentRequests?: PaymentRequest[];
  billingSettings?: PlatformBillingSettings;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const enabledMethods =
    billingSettings.enabled_methods.length > 0
      ? (billingSettings.enabled_methods as ManualPaymentMethod[])
      : (["gcash"] as ManualPaymentMethod[]);
  const [requests, setRequests] = useState<PaymentRequest[]>(
    initialPaymentRequests
  );
  const [livePlanState, setLivePlanState] = useState({
    plan: tenant.plan,
    plan_started_at: tenant.plan_started_at,
    plan_expires_at: tenant.plan_expires_at,
  });
  const [qrOpen, setQrOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<ManualPaymentMethod>(
    enabledMethods[0]
  );
  const [referenceNumber, setReferenceNumber] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 5;

  const plan = getTenantPlan(livePlanState);
  const isExpiredPro =
    livePlanState.plan === "pro" && plan === "free" && Boolean(livePlanState.plan_expires_at);
  const planInfo = PLAN_CONFIG[plan];
  const canSubmitPayment = role === "admin" && tenant.status === "active";
  const pendingRequest = requests.find((r) => r.status === "pending");

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function connectRealtime() {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!active) return;
      if (session?.access_token) {
        await supabase.realtime.setAuth(session.access_token);
      }
      if (!active) return;

      channel = supabase
        .channel(`tenant-billing:${tenant.id}`)
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "tenants",
            filter: `id=eq.${tenant.id}`,
          },
          (payload) => {
            const updated = payload.new as {
              plan?: "free" | "pro";
              plan_started_at?: string | null;
              plan_expires_at?: string | null;
            };
            if (updated.plan === "pro" || updated.plan === "free") {
              setLivePlanState({
                plan: updated.plan,
                plan_started_at: updated.plan_started_at,
                plan_expires_at: updated.plan_expires_at,
              });
              router.refresh();
            }
          }
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "payment_requests",
            filter: `tenant_id=eq.${tenant.id}`,
          },
          (payload) => {
            if (payload.eventType === "UPDATE") {
              const updatedReq = payload.new as PaymentRequest;
              setRequests((prev) =>
                prev.map((r) => (r.id === updatedReq.id ? updatedReq : r))
              );
              router.refresh();
            }
          }
        )
        .subscribe();
    }

    void connectRealtime();

    return () => {
      active = false;
      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [router, tenant.id]);

  async function handleSubmitPayment(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/tenants/${tenant.id}/billing/requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentMethod,
          referenceNumber: referenceNumber.trim(),
          proofUrl: proofUrl.trim(),
          notes: notes.trim(),
        }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg =
          typeof payload?.error === "string"
            ? payload.error
            : payload?.error?.message ?? "Could not submit payment request.";
        setErrorMsg(msg);
        return;
      }

      const created = payload.data as PaymentRequest;
      setRequests((prev) => [created, ...prev]);
      setQrOpen(false);
      setReferenceNumber("");
      setProofUrl("");
      setNotes("");
      toast.success(
        "Payment submitted for review",
        "Super Admin will verify your QR transfer and activate Pro."
      );
      router.refresh();
    } catch {
      setErrorMsg("Network error while submitting payment request.");
    } finally {
      setSubmitting(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(requests.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRequests = requests.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="size-4" />
              Plan &amp; Billing
            </CardTitle>
            <CardDescription>
              Manage your organization&apos;s subscription tier and manual QR
              payment requests.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant={plan === "pro" ? "default" : "secondary"}
              className="gap-1"
            >
              {plan === "pro" && <Sparkles className="size-3" />}
              {planInfo.label} Plan
            </Badge>
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              {plan === "pro"
                ? `${billingSettings.pro_price_label} / month`
                : planInfo.priceLabel}
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-border/70 bg-muted/25 p-3.5">
            <p className="text-xs font-medium text-muted-foreground">
              Members Quota
            </p>
            <p className="mt-1 text-lg font-semibold tabular-nums">
              {memberCount}{" "}
              <span className="text-xs font-normal text-muted-foreground">
                / {planInfo.maxMembers ?? "Unlimited"}
              </span>
            </p>
          </div>
          <div className="rounded-lg border border-border/70 bg-muted/25 p-3.5">
            <p className="text-xs font-medium text-muted-foreground">
              Projects Quota
            </p>
            <p className="mt-1 text-lg font-semibold tabular-nums">
              {projectCount}{" "}
              <span className="text-xs font-normal text-muted-foreground">
                / {planInfo.maxProjects ?? "Unlimited"}
              </span>
            </p>
          </div>
        </div>

        {plan === "pro" && (
          <div className="flex flex-col gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                <Sparkles className="size-4" />
                Pro Plan Active
              </p>
              <p className="text-xs text-muted-foreground">
                Your organization has unlimited members, unlimited projects, and
                unlimited tasks.
              </p>
              {livePlanState.plan_expires_at && (
                <p className="text-xs font-medium text-foreground">
                  {livePlanState.plan_started_at
                    ? `Started ${new Date(livePlanState.plan_started_at).toLocaleDateString()} · `
                    : ""}
                  Expires{" "}
                  {new Date(livePlanState.plan_expires_at).toLocaleDateString()}
                </p>
              )}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Badge className="w-fit border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                Unlimited Quotas
              </Badge>
              {role === "admin" && !pendingRequest && (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  disabled={!canSubmitPayment}
                  onClick={() => {
                    setErrorMsg(null);
                    setQrOpen(true);
                  }}
                >
                  <QrCode className="mr-1 size-3" />
                  Renew (+30d)
                </Button>
              )}
              {role === "admin" && pendingRequest && (
                <Badge variant="outline" className="gap-1">
                  <Clock className="size-3 text-amber-500" />
                  Renewal Pending
                </Badge>
              )}
            </div>
          </div>
        )}

        {plan === "free" && (
          <div className="flex flex-col gap-3 rounded-xl border border-primary/25 bg-accent/35 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">
                {isExpiredPro
                  ? "Pro Subscription Expired — Renew Pro"
                  : `Upgrade to Pro (${billingSettings.pro_price_label} / month)`}
              </p>
              <p className="text-xs text-muted-foreground">
                {isExpiredPro && livePlanState.plan_expires_at
                  ? `Your previous Pro cycle ended on ${new Date(livePlanState.plan_expires_at).toLocaleDateString()}. Submit a QR payment to reactivate Pro for 30 days.`
                  : "Unlock unlimited members, unlimited projects, and unlimited tasks via manual QR transfer."}
              </p>
            </div>

            {role === "admin" && (
              pendingRequest ? (
                <Badge variant="outline" className="w-fit gap-1.5 px-3 py-1">
                  <Clock className="size-3.5 text-amber-500" />
                  Pending Review
                </Badge>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  disabled={!canSubmitPayment}
                  className="w-full shrink-0 gap-1.5 sm:w-auto"
                  onClick={() => {
                    setErrorMsg(null);
                    setQrOpen(true);
                  }}
                >
                  <QrCode className="size-3.5" />
                  Upgrade via QR
                </Button>
              )
            )}
          </div>
        )}

        {role === "admin" && requests.length > 0 && (
          <div className="overflow-hidden rounded-lg border border-border/70">
            <div className="border-b border-border/70 bg-muted/25 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Payment Requests ({requests.length})
            </div>
            <div className="divide-y divide-border/70">
              {pagedRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="truncate text-sm font-medium">
                      Pro Plan ({req.amount_label}) ·{" "}
                      {getPaymentMethodLabel(req.payment_method)} · Ref:{" "}
                      <span className="font-mono">{req.reference_number}</span>
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      Submitted {new Date(req.created_at).toLocaleDateString()}
                      {req.review_note ? ` · Note: ${req.review_note}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {req.proof_url && (
                      <a
                        href={req.proof_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                      >
                        Proof
                        <ExternalLink className="size-3" />
                      </a>
                    )}
                    {req.status === "approved" && (
                      <Badge className="gap-1 border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                        <Check className="size-3" />
                        Approved
                      </Badge>
                    )}
                    {req.status === "pending" && (
                      <Badge variant="outline" className="gap-1">
                        <Clock className="size-3 text-amber-500" />
                        Pending
                      </Badge>
                    )}
                    {req.status === "rejected" && (
                      <Badge variant="destructive" className="gap-1">
                        <XCircle className="size-3" />
                        Rejected
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <PaginationControls
              currentPage={page}
              totalItems={requests.length}
              pageSize={pageSize}
              onPageChange={setPage}
              itemLabel="requests"
            />
          </div>
        )}
      </CardContent>

      <ModalDialog
        open={qrOpen}
        title="Upgrade to Pro via QRPh / E-Wallet"
        description={
          billingSettings.instructions ||
          `Send ${billingSettings.pro_price_label} using one of the enabled payment channels, then submit your reference number for Super Admin verification.`
        }
        onClose={() => {
          if (!submitting) setQrOpen(false);
        }}
      >
        <form onSubmit={handleSubmitPayment} className="space-y-4">
          <div className="flex justify-center">
            <PaymentQrGraphic slug={tenant.slug} settings={billingSettings} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="payment-method">Payment Channel</Label>
            <Select
              value={paymentMethod}
              onValueChange={(val) => {
                if (val) setPaymentMethod(val as ManualPaymentMethod);
              }}
              disabled={submitting}
            >
              <SelectTrigger id="payment-method">
                <SelectValue>
                  {PAYMENT_METHOD_LABELS[paymentMethod] ?? paymentMethod}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {enabledMethods.map((method) => (
                  <SelectItem key={method} value={method}>
                    {PAYMENT_METHOD_LABELS[method] ?? method}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="payment-ref">Reference / Transaction Number</Label>
            <Input
              id="payment-ref"
              placeholder="e.g. TXN-98421045"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              minLength={4}
              maxLength={120}
              required
              disabled={submitting}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="payment-proof">
              Receipt / Screenshot URL (optional)
            </Label>
            <Input
              id="payment-proof"
              type="url"
              placeholder="https://..."
              value={proofUrl}
              onChange={(e) => setProofUrl(e.target.value)}
              disabled={submitting}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="payment-notes">Notes (optional)</Label>
            <Textarea
              id="payment-notes"
              rows={2}
              placeholder="Sender name or transfer details..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={500}
              disabled={submitting}
            />
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => setQrOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Submitting..." : "Submit Payment for Review"}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </Card>
  );
}
