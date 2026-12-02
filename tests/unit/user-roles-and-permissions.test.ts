import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ZodError } from "zod";
import {
  acceptInvitationSchema,
  addMemberSchema,
  createInvitationSchema,
  createPaymentRequestSchema,
  createProjectSchema,
  createTaskSchema,
  parseJsonBody,
  sendMessageSchema,
  updateTenantSchema,
} from "@/lib/validation/schemas";
import { getTenantPlan, PLAN_CONFIG } from "@/lib/billing/plans";
import { formatRelativeTime, getInitials } from "@/lib/utils/format";

function jsonRequest(body: unknown): Request {
  return new Request("http://localhost/api/test", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("User, Role & Workspace Functionalities", () => {
  it("validates organization settings updates for tenant admins", async () => {
    const updated = await parseJsonBody(
      jsonRequest({ name: "Renamed Org", slug: "RENAMED-ORG" }),
      updateTenantSchema
    );
    assert.equal(updated.name, "Renamed Org");
    assert.equal(updated.slug, "renamed-org");

    await assert.rejects(
      () => parseJsonBody(jsonRequest({}), updateTenantSchema),
      ZodError
    );
  });

  it("validates member invitation and acceptance lifecycles", async () => {
    const memberInvite = await parseJsonBody(
      jsonRequest({ email: "teammate@example.com" }),
      createInvitationSchema
    );
    assert.equal(memberInvite.email, "teammate@example.com");
    assert.equal(memberInvite.role, "member");

    const adminInvite = await parseJsonBody(
      jsonRequest({ email: "lead@example.com", role: "admin" }),
      addMemberSchema
    );
    assert.equal(adminInvite.role, "admin");

    await assert.rejects(
      () =>
        parseJsonBody(
          jsonRequest({ email: "attacker@example.com", role: "super_admin" }),
          addMemberSchema
        ),
      ZodError
    );

    const validAccept = await parseJsonBody(
      jsonRequest({ token: "a".repeat(32) }),
      acceptInvitationSchema
    );
    assert.equal(validAccept.token.length, 32);

    await assert.rejects(
      () =>
        parseJsonBody(
          jsonRequest({ token: "too-short" }),
          acceptInvitationSchema
        ),
      ZodError
    );
  });

  it("validates project and task creation defaults and constraints", async () => {
    const project = await parseJsonBody(
      jsonRequest({ name: "Q4 Launch" }),
      createProjectSchema
    );
    assert.equal(project.name, "Q4 Launch");
    assert.equal(project.description, "");

    const task = await parseJsonBody(
      jsonRequest({ title: "Verify deployment" }),
      createTaskSchema
    );
    assert.equal(task.title, "Verify deployment");
    assert.equal(task.status, "todo");
    assert.equal(task.priority, "medium");
    assert.equal(task.assigned_to, null);
    assert.equal(task.due_date, null);

    await assert.rejects(
      () => parseJsonBody(jsonRequest({ title: "   " }), createTaskSchema),
      ZodError
    );
  });

  it("validates conversation messaging and rejects empty/oversized messages", async () => {
    const msg = await parseJsonBody(
      jsonRequest({ content: "Hello team!" }),
      sendMessageSchema
    );
    assert.equal(msg.content, "Hello team!");

    await assert.rejects(
      () => parseJsonBody(jsonRequest({ content: "   \n\t " }), sendMessageSchema),
      ZodError
    );

    await assert.rejects(
      () =>
        parseJsonBody(
          jsonRequest({ content: "x".repeat(4001) }),
          sendMessageSchema
        ),
      ZodError
    );
  });

  it("validates tenant admin payment upgrade submissions", async () => {
    const req = await parseJsonBody(
      jsonRequest({
        referenceNumber: "GCASH-123456",
        paymentMethod: "gcash",
        proofUrl: "https://example.com/receipt.png",
        notes: "Paid for 1 month Pro",
      }),
      createPaymentRequestSchema
    );
    assert.equal(req.paymentMethod, "gcash");
    assert.equal(req.referenceNumber, "GCASH-123456");

    await assert.rejects(
      () =>
        parseJsonBody(
          jsonRequest({
            referenceNumber: "123",
            paymentMethod: "gcash",
            proofUrl: "javascript:alert(1)",
          }),
          createPaymentRequestSchema
        ),
      ZodError
    );
  });

  it("enforces Free vs Pro quota definitions and plan expiration", () => {
    assert.equal(PLAN_CONFIG.free.maxProjects, 3);
    assert.equal(PLAN_CONFIG.free.maxTasksPerProject, 25);
    assert.equal(PLAN_CONFIG.free.maxMembers, 5);

    assert.equal(PLAN_CONFIG.pro.maxProjects, null);
    assert.equal(PLAN_CONFIG.pro.maxTasksPerProject, null);
    assert.equal(PLAN_CONFIG.pro.maxMembers, null);

    const future = new Date(Date.now() + 86400_000).toISOString();
    const past = new Date(Date.now() - 86400_000).toISOString();
    assert.equal(getTenantPlan({ plan: "pro", plan_expires_at: future }), "pro");
    assert.equal(getTenantPlan({ plan: "pro", plan_expires_at: past }), "free");
  });

  it("formats user initials and relative timestamps consistently", () => {
    assert.equal(getInitials("Leo Martinez"), "LM");
    assert.equal(getInitials("Draizen"), "DR");

    const twoMinsAgo = new Date(Date.now() - 2 * 60_000).toISOString();
    assert.equal(formatRelativeTime(twoMinsAgo), "2m ago");
    assert.equal(formatRelativeTime(twoMinsAgo, true), "2m");
  });
});
