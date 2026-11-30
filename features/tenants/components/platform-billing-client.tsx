"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Clock,
  CreditCard,
  ExternalLink,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ModalDialog } from "@/components/shared/modal-dialog";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { SearchInput } from "@/components/shared/search-input";
import { StatCard } from "@/components/shared/stat-card";
import { useToast } from "@/components/shared/toast-provider";
import type {
  PaymentRequest,
  PaymentRequestStatus,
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

export function PlatformBillingClient({
  initialRequests,
}: {
  initialRequests: PlatformPaymentRequestItem[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [requests, setRequests] =
    useState<PlatformPaymentRequestItem[]>(initialRequests);
  const [statusFilter, setStatusFilter] = useState<
    "all" | PaymentRequestStatus
  >("pending");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;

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

  return (
    <div className="space-y-6">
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
