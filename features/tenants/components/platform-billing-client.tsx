"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Clock,
  CreditCard,
  ExternalLink,
  Settings2,
  Trash2,
  Upload,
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
import { Textarea } from "@/components/ui/textarea";
import { ModalDialog } from "@/components/shared/modal-dialog";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { SearchInput } from "@/components/shared/search-input";
import { StatCard } from "@/components/shared/stat-card";
import { useToast } from "@/components/shared/toast-provider";
import {
  DEFAULT_PLATFORM_BILLING_SETTINGS,
  getPaymentMethodLabel,
  type ManualPaymentMethod,
  PAYMENT_METHOD_LABELS,
} from "@/lib/billing/plans";
import type {
  PaymentRequest,
  PaymentRequestStatus,
  PlatformBillingSettings,
  SubscriptionPlan,
} from "@/types/database";

export interface PlatformPaymentRequestItem extends PaymentRequest {
  tenant?: {
    id: string;
    name: string;
    slug: string;
    plan?: SubscriptionPlan;
  } | null;
}

const ALL_PAYMENT_METHODS: ManualPaymentMethod[] = [
  "gcash",
  "maya",
  "bank_qrph",
  "other_ewallet",
];

export function PlatformBillingClient({
  initialRequests,
  initialSettings = DEFAULT_PLATFORM_BILLING_SETTINGS,
}: {
  initialRequests: PlatformPaymentRequestItem[];
  initialSettings?: PlatformBillingSettings;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"queue" | "settings">("queue");
  const [requests, setRequests] =
    useState<PlatformPaymentRequestItem[]>(initialRequests);
  const [statusFilter, setStatusFilter] = useState<
    "all" | PaymentRequestStatus
  >("pending");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [proPriceLabel, setProPriceLabel] = useState(
    initialSettings.pro_price_label
  );
  const [accountName, setAccountName] = useState(initialSettings.account_name);
  const [accountNumber, setAccountNumber] = useState(
    initialSettings.account_number
  );
  const [qrImageUrl, setQrImageUrl] = useState(
    initialSettings.qr_image_url ?? ""
  );
  const [instructions, setInstructions] = useState(
    initialSettings.instructions
  );
  const [enabledMethods, setEnabledMethods] = useState<ManualPaymentMethod[]>(
    initialSettings.enabled_methods.length > 0
      ? (initialSettings.enabled_methods as ManualPaymentMethod[])
      : ["gcash"]
  );
  const [savingSettings, setSavingSettings] = useState(false);

  const [reviewTarget, setReviewTarget] = useState<{
    request: PlatformPaymentRequestItem;
    decision: "approved" | "rejected";
  } | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const pendingCount = requests.filter((r) => r.status === "pending").length;
  const approvedCount = requests.filter((r) => r.status === "approved").length;
  const rejectedCount = requests.filter((r) => r.status === "rejected").length;

  const filteredRequests = requests.filter((r) => {
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      r.reference_number.toLowerCase().includes(q) ||
      (r.tenant?.name.toLowerCase().includes(q) ?? false) ||
      (r.tenant?.slug.toLowerCase().includes(q) ?? false)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredRequests.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRequests = filteredRequests.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  async function handleConfirmReview(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewTarget) return;
    const { request, decision } = reviewTarget;

    setSubmitting(true);
    try {
      const res = await fetch(`/api/platform/billing/${request.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          reviewNote: reviewNote.trim(),
        }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg =
          typeof payload?.error === "string"
            ? payload.error
            : payload?.error?.message ?? "Failed to review payment request.";
        toast.error("Review failed", msg);
        return;
      }

      const updated = payload.data as PaymentRequest;
      setRequests((prev) =>
        prev.map((item) =>
          item.id === request.id
            ? {
                ...item,
                ...updated,
                tenant: item.tenant
                  ? {
                      ...item.tenant,
                      plan:
                        decision === "approved" ? "pro" : item.tenant.plan,
                    }
                  : item.tenant,
              }
            : item
        )
      );
      setReviewTarget(null);
      setReviewNote("");
      toast.success(
        decision === "approved" ? "Payment approved" : "Payment rejected",
        decision === "approved"
          ? `${request.tenant?.name ?? "Organization"} upgraded to Pro.`
          : `Marked ${request.reference_number} as rejected.`
      );
      router.refresh();
    } catch {
      toast.error("Network error", "Could not submit payment review.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleToggleMethod(method: ManualPaymentMethod) {
    setEnabledMethods((prev) => {
      if (prev.includes(method)) {
        if (prev.length === 1) {
          toast.error("At least one payment channel must remain enabled.");
          return prev;
        }
        return prev.filter((m) => m !== method);
      }
      return [...prev, method];
    });
  }

  function handleQrFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Invalid file", "Please upload an image file (PNG, JPG, WebP).");
      return;
    }
    if (file.size > 700 * 1024) {
      toast.error("Image too large", "Please upload a QR image under 700KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setQrImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch("/api/platform/billing/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          proPriceLabel: proPriceLabel.trim(),
          accountName: accountName.trim(),
          accountNumber: accountNumber.trim(),
          qrImageUrl: qrImageUrl.trim(),
          instructions: instructions.trim(),
          enabledMethods,
        }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg =
          typeof payload?.error === "string"
            ? payload.error
            : payload?.error?.message ?? "Failed to save payment settings.";
        toast.error("Could not save settings", msg);
        return;
      }

      toast.success(
        "Payment settings saved",
        "Customer upgrade modals now reflect your updated QR and channels."
      );
      router.refresh();
    } catch {
      toast.error("Network error", "Could not save payment settings.");
    } finally {
      setSavingSettings(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant={activeTab === "queue" ? "default" : "outline"}
          className="gap-1.5"
          onClick={() => setActiveTab("queue")}
        >
          <CreditCard className="size-3.5" />
          Review Queue ({pendingCount})
        </Button>
        <Button
          type="button"
          size="sm"
          variant={activeTab === "settings" ? "default" : "outline"}
          className="gap-1.5"
          onClick={() => setActiveTab("settings")}
        >
          <Settings2 className="size-3.5" />
          Payment Settings
        </Button>
      </div>

      {activeTab === "settings" ? (
        <Card>
          <CardHeader>
            <CardTitle>Receiving Payment Settings</CardTitle>
            <CardDescription>
              Customize the QR code, receiving account details, price, and
              accepted payment channels shown to organization admins.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveSettings} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="settings-price">Pro Monthly Price</Label>
                  <Input
                    id="settings-price"
                    value={proPriceLabel}
                    onChange={(e) => setProPriceLabel(e.target.value)}
                    placeholder="₱999.00"
                    required
                    disabled={savingSettings}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="settings-account-name">
                    Account / Merchant Name
                  </Label>
                  <Input
                    id="settings-account-name"
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    placeholder="Your Name or Business Name"
                    required
                    disabled={savingSettings}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-account-number">
                  Account / Mobile Number (optional)
                </Label>
                <Input
                  id="settings-account-number"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="e.g. 0917 123 4567 · BPI 1234-5678-90"
                  disabled={savingSettings}
                />
              </div>

              <div className="space-y-2">
                <Label>Enabled Payment Channels</Label>
                <div className="flex flex-wrap gap-2">
                  {ALL_PAYMENT_METHODS.map((method) => {
                    const active = enabledMethods.includes(method);
                    return (
                      <Button
                        key={method}
                        type="button"
                        size="xs"
                        variant={active ? "default" : "outline"}
                        onClick={() => handleToggleMethod(method)}
                        disabled={savingSettings}
                        className="gap-1.5"
                      >
                        {active && <Check className="size-3" />}
                        {PAYMENT_METHOD_LABELS[method]}
                      </Button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="settings-qr-url">
                  Custom QR Code Image (upload or URL)
                </Label>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Input
                    id="settings-qr-url"
                    value={qrImageUrl.startsWith("data:image/") ? "" : qrImageUrl}
                    onChange={(e) => setQrImageUrl(e.target.value)}
                    placeholder="https://... or upload a QR image"
                    disabled={savingSettings}
                  />
                  <label className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium transition-colors hover:bg-muted">
                    <Upload className="size-3.5" />
                    Upload QR
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleQrFileChange}
                      className="sr-only"
                      disabled={savingSettings}
                    />
                  </label>
                  {qrImageUrl && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setQrImageUrl("")}
                      disabled={savingSettings}
                      className="shrink-0 text-destructive"
                    >
                      <Trash2 className="mr-1 size-3.5" />
                      Clear
                    </Button>
                  )}
                </div>
                {qrImageUrl && (
                  <div className="mt-2 inline-flex flex-col items-center rounded-xl border border-border bg-white p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrImageUrl}
                      alt="Configured QR preview"
                      className="size-36 rounded-lg object-contain"
                    />
                    <span className="mt-1.5 text-[11px] font-medium text-zinc-600">
                      Customer QR Preview
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-instructions">
                  Payment Instructions
                </Label>
                <Textarea
                  id="settings-instructions"
                  rows={3}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  maxLength={600}
                  disabled={savingSettings}
                />
              </div>

              <Button
                type="submit"
                disabled={savingSettings}
                className="w-full sm:w-auto"
              >
                {savingSettings ? "Saving..." : "Save Payment Settings"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatCard
          label="Pending Reviews"
          value={pendingCount}
          icon={Clock}
          className="col-span-2 sm:col-span-1"
        />
        <StatCard label="Approved" value={approvedCount} icon={Check} />
        <StatCard label="Rejected" value={rejectedCount} icon={XCircle} />
      </div>

      <Card className="gap-0 overflow-hidden p-0">
        <div className="flex flex-col gap-3 border-b border-border/70 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: "pending", label: `Pending (${pendingCount})` },
                { key: "approved", label: `Approved (${approvedCount})` },
                { key: "rejected", label: `Rejected (${rejectedCount})` },
                { key: "all", label: `All (${requests.length})` },
              ] as const
            ).map((tab) => (
              <Button
                key={tab.key}
                type="button"
                size="xs"
                variant={statusFilter === tab.key ? "default" : "outline"}
                onClick={() => {
                  setStatusFilter(tab.key);
                  setPage(1);
                }}
              >
                {tab.label}
              </Button>
            ))}
          </div>
          <SearchInput
            value={query}
            onChange={(val) => {
              setQuery(val);
              setPage(1);
            }}
            placeholder="Search org or reference..."
            className="w-full sm:w-64"
          />
        </div>

        <div className="divide-y divide-border/70">
          {filteredRequests.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-1.5 px-4 py-10 text-center">
              <CreditCard className="size-6 text-muted-foreground" />
              <p className="text-sm font-medium">No payment requests</p>
              <p className="text-xs text-muted-foreground">
                Manual QR upgrade submissions from organization admins will
                appear here.
              </p>
            </div>
          ) : (
            pagedRequests.map((req) => (
              <div
                key={req.id}
                className="flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {req.tenant ? (
                      <Link
                        href={`/platform/tenants/${req.tenant.id}`}
                        className="truncate text-sm font-semibold hover:underline"
                      >
                        {req.tenant.name}
                      </Link>
                    ) : (
                      <span className="text-sm font-semibold">
                        Unknown Tenant
                      </span>
                    )}
                    <Badge variant="secondary">
                      Pro · {req.amount_label}
                    </Badge>
                    <Badge variant="outline">
                      {getPaymentMethodLabel(req.payment_method)}
                    </Badge>
                    {req.status === "pending" && (
                      <Badge variant="outline">Pending</Badge>
                    )}
                    {req.status === "approved" && (
                      <Badge className="gap-1 border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                        <Check className="size-3" />
                        Approved
                      </Badge>
                    )}
                    {req.status === "rejected" && (
                      <Badge variant="destructive">Rejected</Badge>
                    )}
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    Ref:{" "}
                    <span className="font-mono text-foreground">
                      {req.reference_number}
                    </span>{" "}
                    · Submitted{" "}
                    {new Date(req.created_at).toLocaleDateString()}
                    {req.notes ? ` · "${req.notes}"` : ""}
                  </p>
                  {req.review_note && (
                    <p className="truncate text-xs text-muted-foreground">
                      Review note: {req.review_note}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {req.proof_url && (
                    <a
                      href={req.proof_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button type="button" variant="outline" size="xs">
                        <ExternalLink className="mr-1 size-3" />
                        Proof
                      </Button>
                    </a>
                  )}
                  {req.status === "pending" && (
                    <>
                      <Button
                        type="button"
                        size="xs"
                        onClick={() => {
                          setReviewNote("");
                          setReviewTarget({
                            request: req,
                            decision: "approved",
                          });
                        }}
                      >
                        Approve Pro
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="xs"
                        onClick={() => {
                          setReviewNote("");
                          setReviewTarget({
                            request: req,
                            decision: "rejected",
                          });
                        }}
                      >
                        Reject
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <PaginationControls
          currentPage={page}
          totalItems={filteredRequests.length}
          pageSize={pageSize}
          onPageChange={setPage}
          itemLabel="requests"
        />
      </Card>
        </>
      )}

      <ModalDialog
        open={Boolean(reviewTarget)}
        title={
          reviewTarget?.decision === "approved"
            ? "Approve Pro Upgrade"
            : "Reject Payment Request"
        }
        description={
          reviewTarget
            ? `${reviewTarget.request.tenant?.name ?? "Organization"} · Ref: ${reviewTarget.request.reference_number}`
            : undefined
        }
        onClose={() => {
          if (!submitting) setReviewTarget(null);
        }}
      >
        <form onSubmit={handleConfirmReview} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="review-note">Review note (optional)</Label>
            <Textarea
              id="review-note"
              rows={2}
              placeholder={
                reviewTarget?.decision === "approved"
                  ? "Verified QR transfer receipt."
                  : "Reason for rejection (e.g. reference not found)..."
              }
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              maxLength={500}
              disabled={submitting}
            />
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => setReviewTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant={
                reviewTarget?.decision === "rejected"
                  ? "destructive"
                  : "default"
              }
              disabled={submitting}
            >
              {submitting
                ? "Saving..."
                : reviewTarget?.decision === "approved"
                  ? "Confirm & Activate Pro"
                  : "Confirm Rejection"}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
