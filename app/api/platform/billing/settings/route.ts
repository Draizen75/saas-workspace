import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/authorization/rbac";
import { getPlatformBillingSettings } from "@/lib/billing/plans";
import { handleApiError } from "@/lib/errors/app-error";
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
    const { supabase } = await requireSuperAdmin();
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

    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
