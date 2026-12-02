import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ZodError } from "zod";
import {
  deleteAccountSchema,
  parseJsonBody,
  platformSetSuperAdminSchema,
  platformUpdateTenantSchema,
  reviewPaymentRequestSchema,
  updateMemberRoleSchema,
  updatePlatformBillingSettingsSchema,
  updateProjectSchema,
  updateTaskSchema,
} from "@/lib/validation/schemas";
import { recordPlatformAuditLog } from "@/lib/platform/audit";

function jsonRequest(body: unknown): Request {
  return new Request("http://localhost/api/test", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Platform & Workspace Lifecycle Validation", () => {
  it("validates tenant lifecycle updates (rename, slug, suspend/activate, plan)", async () => {
    const suspend = await parseJsonBody(
      jsonRequest({ status: "suspended" }),
      platformUpdateTenantSchema
    );
    assert.equal(suspend.status, "suspended");

    const upgrade = await parseJsonBody(
      jsonRequest({ plan: "pro", name: "Acme Corp", slug: "ACME-CORP" }),
      platformUpdateTenantSchema
    );
    assert.equal(upgrade.plan, "pro");
    assert.equal(upgrade.slug, "acme-corp");

    await assert.rejects(
      () => parseJsonBody(jsonRequest({}), platformUpdateTenantSchema),
      ZodError
    );

    await assert.rejects(
      () =>
        parseJsonBody(
          jsonRequest({ slug: "bad slug!" }),
          platformUpdateTenantSchema
        ),
      ZodError
    );
  });

  it("validates super_admin role grant/revoke payloads", async () => {
    const grant = await parseJsonBody(
      jsonRequest({ isSuperAdmin: true }),
      platformSetSuperAdminSchema
    );
    assert.equal(grant.isSuperAdmin, true);

    await assert.rejects(
      () =>
        parseJsonBody(
          jsonRequest({ isSuperAdmin: "yes" }),
          platformSetSuperAdminSchema
        ),
      ZodError
    );
  });

  it("validates member role updates and project archive/restore lifecycle", async () => {
    const roleAdmin = await parseJsonBody(
      jsonRequest({ role: "admin" }),
      updateMemberRoleSchema
    );
    assert.equal(roleAdmin.role, "admin");

    await assert.rejects(
      () =>
        parseJsonBody(jsonRequest({ role: "owner" }), updateMemberRoleSchema),
      ZodError
    );

    const archived = await parseJsonBody(
      jsonRequest({ status: "archived" }),
      updateProjectSchema
    );
    assert.equal(archived.status, "archived");

    const restored = await parseJsonBody(
      jsonRequest({ status: "active", name: "Restored Project" }),
      updateProjectSchema
    );
    assert.equal(restored.status, "active");
    assert.equal(restored.name, "Restored Project");
  });

  it("validates task status, reassignment, unassignment, and due date", async () => {
    const assigned = await parseJsonBody(
      jsonRequest({
        status: "in_progress",
        assigned_to: "550e8400-e29b-41d4-a716-446655440000",
        due_date: "2026-12-31",
      }),
      updateTaskSchema
    );
    assert.equal(assigned.status, "in_progress");
    assert.equal(
      assigned.assigned_to,
      "550e8400-e29b-41d4-a716-446655440000"
    );

    const unassigned = await parseJsonBody(
      jsonRequest({ assigned_to: null, status: "done" }),
      updateTaskSchema
    );
    assert.equal(unassigned.assigned_to, null);
    assert.equal(unassigned.status, "done");

    await assert.rejects(
      () =>
        parseJsonBody(
          jsonRequest({ due_date: "12/31/2026" }),
          updateTaskSchema
        ),
      ZodError
    );
  });

  it("validates billing payment review and billing settings payloads", async () => {
    const approved = await parseJsonBody(
      jsonRequest({ decision: "approved", reviewNote: "Verified GCash ref" }),
      reviewPaymentRequestSchema
    );
    assert.equal(approved.decision, "approved");

    await assert.rejects(
      () =>
        parseJsonBody(
          jsonRequest({ decision: "pending" }),
          reviewPaymentRequestSchema
        ),
      ZodError
    );

    const settings = await parseJsonBody(
      jsonRequest({
        proPriceLabel: "PHP 499 / month",
        accountName: "SaaS Workspace",
        accountNumber: "09171234567",
        qrImageUrl: "https://example.com/qr.png",
        instructions: "Send receipt",
        enabledMethods: ["gcash", "maya"],
      }),
      updatePlatformBillingSettingsSchema
    );
    assert.deepEqual(settings.enabledMethods, ["gcash", "maya"]);
  });

  it("enforces exact DELETE confirmation on account deletion", async () => {
    const valid = await parseJsonBody(
      jsonRequest({ confirmation: "DELETE" }),
      deleteAccountSchema
    );
    assert.equal(valid.confirmation, "DELETE");

    await assert.rejects(
      () =>
        parseJsonBody(
          jsonRequest({ confirmation: "delete" }),
          deleteAccountSchema
        ),
      ZodError
    );
  });
});

describe("Platform Audit Logger", () => {
  it("writes expected payload and never throws when insert fails", async () => {
    const inserted: Array<Record<string, unknown>> = [];
    const mockSuccessClient = {
      from: () => ({
        insert: async (row: Record<string, unknown>) => {
          inserted.push(row);
          return { error: null };
        },
      }),
    };

    await recordPlatformAuditLog(
      mockSuccessClient as never,
      {
        actorId: "550e8400-e29b-41d4-a716-446655440000",
        actorEmail: "admin@example.com",
        action: "tenant.suspended",
        targetType: "tenant",
        targetId: "550e8400-e29b-41d4-a716-446655440001",
        targetLabel: "Acme Org",
        metadata: { status: "suspended" },
      }
    );

    assert.equal(inserted.length, 1);
    assert.equal(inserted[0].action, "tenant.suspended");
    assert.equal(inserted[0].actor_email, "admin@example.com");

    const mockFailingClient = {
      from: () => ({
        insert: async () => {
          throw new Error("relation platform_audit_logs does not exist");
        },
      }),
    };

    await assert.doesNotReject(() =>
      recordPlatformAuditLog(mockFailingClient as never, {
        actorId: "550e8400-e29b-41d4-a716-446655440000",
        action: "user.deleted",
        targetType: "user",
      })
    );
  });
});
