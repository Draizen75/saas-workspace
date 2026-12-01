import { NextRequest, NextResponse } from "next/server";
import {
  requireActiveTenantAdmin,
  requireTenantAdmin,
} from "@/lib/authorization/rbac";
import {
  ConflictError,
  handleApiError,
  ValidationError,
} from "@/lib/errors/app-error";
import { getPlatformBillingSettings } from "@/lib/billing/plans";
import { enforceRateLimit } from "@/lib/rate-limit/limiter";
import {
  createPaymentRequestSchema,
  parseJsonBody,
  parseUuidParam,
} from "@/lib/validation/schemas";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId: rawTenantId } = await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");

    const { supabase } = await requireTenantAdmin(tenantId);

    const { data, error } = await supabase
      .from("payment_requests")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(30);

    if (error) throw error;

    return NextResponse.json({ data: data ?? [] }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId: rawTenantId } = await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");

    const { supabase, user } = await requireActiveTenantAdmin(tenantId);
    await enforceRateLimit({
      key: `billing-submit:${tenantId}`,
      limit: 5,
      windowMs: 5 * 60_000,
    });
    const body = await parseJsonBody(request, createPaymentRequestSchema);

    const { data: existingPending } = await supabase
      .from("payment_requests")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("status", "pending")
      .limit(1);

    if (existingPending && existingPending.length > 0) {
      throw new ConflictError(
        "A payment request is already pending Super Admin review."
      );
    }

    const settings = await getPlatformBillingSettings(supabase);
    if (!settings.enabled_methods.includes(body.paymentMethod)) {
      throw new ValidationError(
        "The selected payment channel is currently disabled by the platform."
      );
    }

    const { data, error } = await supabase
      .from("payment_requests")
      .insert({
        tenant_id: tenantId,
        submitted_by: user.id,
        requested_plan: "pro",
        amount_label: settings.pro_price_label,
        payment_method: body.paymentMethod,
        reference_number: body.referenceNumber,
        proof_url: body.proofUrl || null,
        notes: body.notes,
        status: "pending",
      })
      .select("*")
      .single();

    if (error) throw error;

    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
