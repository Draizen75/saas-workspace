import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/authorization/rbac";
import { getPlatformBillingSettings } from "@/lib/billing/plans";
import { handleApiError } from "@/lib/errors/app-error";
import { recordPlatformAuditLog } from "@/lib/platform/audit";
import {
  parseJsonBody,
  updatePlatformBillingSettingsSchema,
} from "@/lib/validation/schemas";

export async function GET() {
  try {
    const { supabase } = await requireSuperAdmin();
    const settings = await getPlatformBillingSettings(supabase);
    return NextResponse.json({ data: settings }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { supabase, user } = await requireSuperAdmin();
    const body = await parseJsonBody(
      request,
      updatePlatformBillingSettingsSchema
    );

    const { data, error } = await supabase
      .from("platform_billing_settings")
      .upsert(
        {
          id: 1,
          pro_price_label: body.proPriceLabel,
          account_name: body.accountName,
          account_number: body.accountNumber,
          qr_image_url: body.qrImageUrl || null,
          instructions: body.instructions,
          enabled_methods: body.enabledMethods,
        },
        { onConflict: "id" }
      )
      .select("*")
      .single();

    if (error) throw error;

    await recordPlatformAuditLog(supabase, {
      actorId: user.id,
      actorEmail: user.email,
      action: "billing.settings_updated",
      targetType: "billing_settings",
      targetId: "1",
      targetLabel: body.proPriceLabel,
      metadata: { enabledMethods: body.enabledMethods },
    });

    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
