import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  getPaymentMethodLabel,
  getTenantPlan,
  PLAN_CONFIG,
} from "../../lib/billing/plans";

describe("Subscription Plans & Expiration", () => {
  it("returns free for null or free tenants", () => {
    assert.equal(getTenantPlan(null), "free");
    assert.equal(getTenantPlan({ plan: "free" }), "free");
  });

  it("returns pro when plan is pro and expiry is in the future or null", () => {
    const future = new Date(Date.now() + 86_400_000).toISOString();
    assert.equal(
      getTenantPlan({ plan: "pro", plan_expires_at: future }),
      "pro"
    );
    assert.equal(getTenantPlan({ plan: "pro", plan_expires_at: null }), "pro");
  });

  it("automatically downgrades expired pro tenants to free", () => {
    const past = new Date(Date.now() - 60_000).toISOString();
    assert.equal(
      getTenantPlan({ plan: "pro", plan_expires_at: past }),
      "free"
    );
  });

  it("defines expected Free vs Pro quotas and payment channel labels", () => {
    assert.equal(PLAN_CONFIG.free.maxMembers, 5);
    assert.equal(PLAN_CONFIG.free.maxProjects, 3);
    assert.equal(PLAN_CONFIG.free.maxTasksPerProject, 25);
    assert.equal(PLAN_CONFIG.pro.maxMembers, null);
    assert.equal(getPaymentMethodLabel("gcash"), "GCash");
    assert.equal(getPaymentMethodLabel("bank_qrph"), "Bank Transfer (QRPh)");
  });
});
