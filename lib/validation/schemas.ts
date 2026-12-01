import { z } from "zod";
import { ValidationError } from "@/lib/errors/app-error";

export const uuidSchema = z.string().uuid("Invalid UUID format");

export const createTenantSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Organization name must be at least 2 characters")
    .max(100, "Organization name must be at most 100 characters"),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Slug must be at least 2 characters")
    .max(64, "Slug must be at most 64 characters")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug may only contain lowercase letters, numbers, and single hyphens"
    ),
});

export const updateTenantSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Organization name must be at least 2 characters")
      .max(100, "Organization name must be at most 100 characters")
      .optional(),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(2)
      .max(64)
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "Slug may only contain lowercase letters, numbers, and single hyphens"
      )
      .optional(),
  })
  .refine((data) => data.name !== undefined || data.slug !== undefined, {
    message: "At least one field (name or slug) must be provided",
  });

export const addMemberSchema = z.object({
  email: z.string().trim().email("Valid email address is required"),
  role: z.enum(["admin", "member"]).default("member"),
});

export const updateMemberRoleSchema = z.object({
  role: z.enum(["admin", "member"]),
});

export const createProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Project name is required")
    .max(120, "Project name must be at most 120 characters"),
  description: z.string().trim().max(2000).optional().default(""),
});

export const updateProjectSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(2000).optional(),
    status: z.enum(["active", "archived"]).optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.description !== undefined ||
      data.status !== undefined,
    { message: "At least one field must be provided" }
  );

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Task title is required")
    .max(200, "Task title must be at most 200 characters"),
  description: z.string().trim().max(4000).optional().default(""),
  status: z.enum(["todo", "in_progress", "done"]).optional().default("todo"),
  priority: z.enum(["low", "medium", "high"]).optional().default("medium"),
  assigned_to: uuidSchema.nullable().optional().default(null),
  due_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "due_date must be YYYY-MM-DD")
    .nullable()
    .optional()
    .default(null),
});

export const updateTaskSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(4000).optional(),
    status: z.enum(["todo", "in_progress", "done"]).optional(),
    priority: z.enum(["low", "medium", "high"]).optional(),
    assigned_to: uuidSchema.nullable().optional(),
    due_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "due_date must be YYYY-MM-DD")
      .nullable()
      .optional(),
    completion_note: z.string().trim().max(2000).nullable().optional(),
    proof_url: z
      .string()
      .trim()
      .url("Proof URL must be a valid http/https URL")
      .refine(
        (u) => u.startsWith("http://") || u.startsWith("https://"),
        "Only http/https URLs are allowed"
      )
      .nullable()
      .optional(),
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: "At least one field must be provided",
  });

export const sendMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(4000, "Message must be at most 4000 characters"),
});

export const platformUpdateTenantSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Organization name must be at least 2 characters")
      .max(100, "Organization name must be at most 100 characters")
      .optional(),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(2)
      .max(64)
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "Slug may only contain lowercase letters, numbers, and single hyphens"
      )
      .optional(),
    status: z.enum(["active", "suspended"]).optional(),
    plan: z.enum(["free", "pro"]).optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.slug !== undefined ||
      data.status !== undefined ||
      data.plan !== undefined,
    { message: "At least one field must be provided" }
  );

export const platformSetSuperAdminSchema = z.object({
  isSuperAdmin: z.boolean(),
});

export const createInvitationSchema = addMemberSchema;

export const acceptInvitationSchema = z.object({
  token: z
    .string()
    .trim()
    .min(16, "Invalid invitation token")
    .max(256, "Invalid invitation token"),
});

export const deleteAccountSchema = z.object({
  confirmation: z
    .string()
    .trim()
    .refine((val) => val === "DELETE", {
      message: 'Type "DELETE" to confirm account deletion',
    }),
});

export const createPaymentRequestSchema = z.object({
  paymentMethod: z
    .enum(["gcash", "maya", "bank_qrph", "other_ewallet"])
    .optional()
    .default("gcash"),
  referenceNumber: z
    .string()
    .trim()
    .min(4, "Reference number must be at least 4 characters")
    .max(120, "Reference number must be at most 120 characters"),
  proofUrl: z
    .string()
    .trim()
    .url("Proof URL must be a valid http/https URL")
    .refine(
      (u) => u.startsWith("https://") || u.startsWith("http://"),
      "Only http/https URLs are allowed"
    )
    .optional()
    .or(z.literal("")),
  notes: z
    .string()
    .trim()
    .max(500, "Notes must be at most 500 characters")
    .optional()
    .default(""),
});

export const reviewPaymentRequestSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  reviewNote: z
    .string()
    .trim()
    .max(500, "Review note must be at most 500 characters")
    .optional()
    .default(""),
});

export const updatePlatformBillingSettingsSchema = z.object({
  proPriceLabel: z
    .string()
    .trim()
    .min(1, "Price label is required")
    .max(40, "Price label must be at most 40 characters"),
  accountName: z
    .string()
    .trim()
    .min(1, "Account name is required")
    .max(120, "Account name must be at most 120 characters"),
  accountNumber: z
    .string()
    .trim()
    .max(120, "Account number must be at most 120 characters")
    .optional()
    .default(""),
  qrImageUrl: z
    .string()
    .trim()
    .max(1_000_000, "QR image data is too large (max ~750KB)")
    .refine(
      (val) =>
        val === "" ||
        val.startsWith("https://") ||
        val.startsWith("http://") ||
        /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(
          val
        ),
      "QR image must be an http/https URL or a PNG/JPEG/WebP/GIF image"
    )
    .optional()
    .default(""),
  instructions: z
    .string()
    .trim()
    .max(600, "Instructions must be at most 600 characters")
    .optional()
    .default(""),
  enabledMethods: z
    .array(z.enum(["gcash", "maya", "bank_qrph", "other_ewallet"]))
    .min(1, "Enable at least one payment channel"),
});

/**
 * Safely parses a JSON request body and validates it against a Zod schema.
 * Throws ValidationError (400) if JSON is malformed or schema validation fails.
 */
export async function parseJsonBody<T>(
  request: Request,
  schema: z.ZodType<T>
): Promise<T> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new ValidationError("Invalid JSON request body");
  }
  return schema.parse(raw);
}

/**
 * Validates a route parameter as a UUID, throwing ValidationError (400) if invalid.
 */
export function parseUuidParam(value: string, label = "id"): string {
  const result = uuidSchema.safeParse(value);
  if (!result.success) {
    throw new ValidationError(`Invalid ${label} format`);
  }
  return result.data;
}
