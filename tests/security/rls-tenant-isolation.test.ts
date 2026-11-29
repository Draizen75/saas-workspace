import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const USER_A_EMAIL = process.env.TEST_USER_A_EMAIL;
const USER_A_PASSWORD = process.env.TEST_USER_A_PASSWORD;
const USER_B_EMAIL = process.env.TEST_USER_B_EMAIL;
const USER_B_PASSWORD = process.env.TEST_USER_B_PASSWORD;

const hasLiveEnv = Boolean(
  SUPABASE_URL &&
    SUPABASE_KEY &&
    USER_A_EMAIL &&
    USER_A_PASSWORD &&
    USER_B_EMAIL &&
    USER_B_PASSWORD
);

describe("Supabase RLS & Multi-Tenant Isolation", () => {
  it("blocks unauthenticated reads on protected tenant tables", async (t) => {
    if (!SUPABASE_URL || !SUPABASE_KEY) {
      t.skip("NEXT_PUBLIC_SUPABASE_URL / KEY not loaded in environment");
      return;
    }

    const anon = createClient(SUPABASE_URL, SUPABASE_KEY);
    const [tenants, projects, tasks, messages] = await Promise.all([
      anon.from("tenants").select("id"),
      anon.from("projects").select("id"),
      anon.from("tasks").select("id"),
      anon.from("messages").select("id"),
    ]);

    assert.equal(tenants.data?.length ?? 0, 0);
    assert.equal(projects.data?.length ?? 0, 0);
    assert.equal(tasks.data?.length ?? 0, 0);
    assert.equal(messages.data?.length ?? 0, 0);
  });

  it("enforces Tenant A vs Tenant B isolation and cross-tenant FK rejection", async (t) => {
    if (!hasLiveEnv || !SUPABASE_URL || !SUPABASE_KEY) {
      t.skip(
        "Set TEST_USER_A_EMAIL/PASSWORD and TEST_USER_B_EMAIL/PASSWORD to run live multi-tenant isolation tests"
      );
      return;
    }

    const clientA = createClient(SUPABASE_URL, SUPABASE_KEY);
    const clientB = createClient(SUPABASE_URL, SUPABASE_KEY);

    const authA = await clientA.auth.signInWithPassword({
      email: USER_A_EMAIL!,
      password: USER_A_PASSWORD!,
    });
    assert.equal(authA.error, null);

    const authB = await clientB.auth.signInWithPassword({
      email: USER_B_EMAIL!,
      password: USER_B_PASSWORD!,
    });
    assert.equal(authB.error, null);

    const slugA = `test-tenant-a-${Date.now()}`;
    const slugB = `test-tenant-b-${Date.now()}`;

    const { data: tenantA, error: errA } = await clientA.rpc(
      "create_tenant_with_admin",
      { p_name: "Test Tenant A", p_slug: slugA }
    );
    assert.equal(errA, null);

    const { data: tenantB, error: errB } = await clientB.rpc(
      "create_tenant_with_admin",
      { p_name: "Test Tenant B", p_slug: slugB }
    );
    assert.equal(errB, null);

    // Tenant B creates a project
    const { data: projectB, error: projBErr } = await clientB
      .from("projects")
      .insert({
        tenant_id: tenantB.id,
        name: "Secret Project B",
        created_by: authB.data.user!.id,
      })
      .select("*")
      .single();
    assert.equal(projBErr, null);

    // Tenant A cannot read Tenant B's project
    const { data: leakedProjects } = await clientA
      .from("projects")
      .select("*")
      .eq("id", projectB.id);
    assert.equal(leakedProjects?.length ?? 0, 0);

    // Cross-tenant FK test: Tenant A tries to create a task in Tenant A referencing Tenant B's project
    const { error: crossFkErr } = await clientA.from("tasks").insert({
      tenant_id: tenantA.id,
      project_id: projectB.id,
      title: "Cross-tenant attack",
      created_by: authA.data.user!.id,
    });
    assert.notEqual(crossFkErr, null);

    // Tenant A cannot post a message into Tenant B's conversation
    const { data: convB } = await clientB
      .from("conversations")
      .select("id")
      .eq("tenant_id", tenantB.id)
      .single();

    const { error: msgErr } = await clientA.from("messages").insert({
      tenant_id: tenantB.id,
      conversation_id: convB!.id,
      sender_id: authA.data.user!.id,
      content: "Unauthorized message",
    });
    assert.notEqual(msgErr, null);
  });
});
