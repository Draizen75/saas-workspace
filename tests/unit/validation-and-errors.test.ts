import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  addMemberSchema,
  createPaymentRequestSchema,
  createProjectSchema,
  createTaskSchema,
  createTenantSchema,
  deleteAccountSchema,
  parseUuidParam,
  sendMessageSchema,
  updatePlatformBillingSettingsSchema,
  updateTaskSchema,
} from "../../lib/validation/schemas";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
  handleApiError,
} from "../../lib/errors/app-error";

describe("Validation Schemas", () => {
  it("accepts valid tenant creation input and normalizes slug", () => {
    const parsed = createTenantSchema.parse({
      name: "  Acme Corp  ",
      slug: "ACME-CORP",
    });
    assert.equal(parsed.name, "Acme Corp");
    assert.equal(parsed.slug, "acme-corp");
  });

  it("rejects invalid tenant slug with spaces or symbols", () => {
    const res = createTenantSchema.safeParse({
      name: "Acme",
      slug: "acme corp!",
    });
    assert.equal(res.success, false);
  });

  it("validates UUID params and throws ValidationError on invalid UUID", () => {
    const valid = "11111111-1111-4111-8111-111111111111";
    assert.equal(parseUuidParam(valid, "tenantId"), valid);
    assert.throws(
      () => parseUuidParam("not-a-uuid", "tenantId"),
      ValidationError
    );
  });

  it("requires at least one field on task update", () => {
    const res = updateTaskSchema.safeParse({});
    assert.equal(res.success, false);
  });

  it("accepts valid project, task, member, and message payloads", () => {
    assert.equal(
      createProjectSchema.safeParse({ name: "Core API" }).success,
      true
    );
    assert.equal(
      createTaskSchema.safeParse({ title: "Add RLS", priority: "high" }).success,
      true
    );
    assert.equal(
      addMemberSchema.safeParse({ email: "dev@acme.com", role: "member" })
        .success,
      true
    );
    assert.equal(
      sendMessageSchema.safeParse({ content: "Hello team" }).success,
      true
    );
  });

  it("rejects empty messages", () => {
    assert.equal(sendMessageSchema.safeParse({ content: "   " }).success, false);
  });

  it("rejects javascript: and data: URLs in task proof_url and payment proofUrl", () => {
    assert.equal(
      updateTaskSchema.safeParse({ proof_url: "javascript:alert(1)" }).success,
      false
    );
    assert.equal(
      createPaymentRequestSchema.safeParse({
        referenceNumber: "TXN-12345",
        proofUrl: "javascript:alert(1)",
      }).success,
      false
    );
    assert.equal(
      createPaymentRequestSchema.safeParse({
        referenceNumber: "TXN-12345",
        proofUrl: "data:text/html,<script>alert(1)</script>",
      }).success,
      false
    );
    assert.equal(
      createPaymentRequestSchema.safeParse({
        paymentMethod: "gcash",
        referenceNumber: "TXN-12345",
        proofUrl: "https://example.com/receipt.png",
      }).success,
      true
    );
  });

  it("rejects SVG data URLs in billing qrImageUrl and requires DELETE confirmation", () => {
    assert.equal(
      updatePlatformBillingSettingsSchema.safeParse({
        proPriceLabel: "₱999.00",
        accountName: "SaaS Workspace",
        qrImageUrl: "data:image/svg+xml;base64,PHN2Zz4=",
        enabledMethods: ["gcash"],
      }).success,
      false
    );
    assert.equal(
      updatePlatformBillingSettingsSchema.safeParse({
        proPriceLabel: "₱999.00",
        accountName: "SaaS Workspace",
        qrImageUrl: "data:image/png;base64,iVBORw0KGgo=",
        enabledMethods: ["gcash", "maya"],
      }).success,
      true
    );
    assert.equal(
      deleteAccountSchema.safeParse({ confirmation: "delete" }).success,
      false
    );
    assert.equal(
      deleteAccountSchema.safeParse({ confirmation: "DELETE" }).success,
      true
    );
  });
});

describe("Error Handling & HTTP Status Codes", () => {
  it("maps AppError subclasses to exact HTTP status codes", async () => {
    const cases: Array<[Error, number, string]> = [
      [new ValidationError("Bad input"), 400, "VALIDATION_ERROR"],
      [new UnauthorizedError(), 401, "UNAUTHORIZED"],
      [new ForbiddenError(), 403, "FORBIDDEN"],
      [new NotFoundError(), 404, "NOT_FOUND"],
      [new ConflictError(), 409, "CONFLICT"],
    ];

    for (const [err, expectedStatus, expectedCode] of cases) {
      const res = handleApiError(err);
      assert.equal(res.status, expectedStatus);
      const json = (await res.json()) as { error: { code: string } };
      assert.equal(json.error.code, expectedCode);
    }
  });

  it("maps PostgreSQL error codes safely without leaking internals", async () => {
    const dup = handleApiError({ code: "23505", detail: "internal secret" });
    assert.equal(dup.status, 409);
    const dupBody = (await dup.json()) as { error: { message: string } };
    assert.equal(dupBody.error.message.includes("secret"), false);

    const fk = handleApiError({ code: "23503" });
    assert.equal(fk.status, 400);

    const rls = handleApiError({ code: "42501" });
    assert.equal(rls.status, 403);

    const notFound = handleApiError({ code: "P0002" });
    assert.equal(notFound.status, 404);
  });

  it("returns 500 for unknown errors without leaking stack traces", async () => {
    const origError = console.error;
    console.error = () => {};
    try {
      const res = handleApiError(new Error("db password leaked"));
      assert.equal(res.status, 500);
      const body = (await res.json()) as { error: { message: string } };
      assert.equal(body.error.message, "An unexpected error occurred");
    } finally {
      console.error = origError;
    }
  });
});
