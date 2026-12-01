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

    // P0.3: Direct INSERT into activity_logs and notifications must be rejected
    const { error: forgedActivityErr } = await clientA
      .from("activity_logs")
      .insert({
        tenant_id: tenantA.id,
        actor_id: authA.data.user!.id,
        entity_type: "project",
        entity_id: tenantA.id,
        entity_title: "Forged",
        action: "created",
      });
    assert.notEqual(forgedActivityErr, null);

    const { error: forgedNotifErr } = await clientA
      .from("notifications")
      .insert({
        tenant_id: tenantA.id,
        user_id: authA.data.user!.id,
        actor_id: authA.data.user!.id,
        type: "task_assigned",
        title: "Forged",
      });
    assert.notEqual(forgedNotifErr, null);

    // P0.2: Direct Supabase project inserts beyond 3 active projects on Free must be rejected
    for (let i = 1; i <= 3; i++) {
      const { error }: { error: unknown } = await clientA
        .from("projects")
        .insert({
          tenant_id: tenantA.id,
          name: `Free Project ${i}`,
          created_by: authA.data.user!.id,
        });
      assert.equal(error, null);
    }
    const { error: fourthProjErr } = await clientA.from("projects").insert({
      tenant_id: tenantA.id,
      name: "Over-limit Project 4",
      created_by: authA.data.user!.id,
    });
    assert.notEqual(fourthProjErr, null);

    // P0.1 & P0.4: Add User B as member of Tenant A, test task-field bypass & last-admin protection
    const { error: addMemberErr } = await clientA.rpc(
      "add_tenant_member_by_email",
      {
        p_tenant_id: tenantA.id,
        p_email: USER_B_EMAIL!,
        p_role_name: "member",
      }
    );
    assert.equal(addMemberErr, null);

    // Last admin (User A) cannot delete or demote themselves while User B is a member
    const { error: lastAdminDelErr } = await clientA
      .from("memberships")
      .delete()
      .eq("tenant_id", tenantA.id)
      .eq("user_id", authA.data.user!.id);
    assert.notEqual(lastAdminDelErr, null);

    // Assigned member (User B) cannot modify task title directly via Supabase
    const { data: projA } = await clientA
      .from("projects")
      .select("id")
      .eq("tenant_id", tenantA.id)
      .limit(1)
      .single();

    const { data: taskA } = await clientA
      .from("tasks")
      .insert({
        tenant_id: tenantA.id,
        project_id: projA!.id,
        title: "Original Title",
        assigned_to: authB.data.user!.id,
        created_by: authA.data.user!.id,
      })
      .select("*")
      .single();

    const { error: bypassTitleErr } = await clientB
      .from("tasks")
      .update({ title: "Tampered Title" })
      .eq("id", taskA!.id);
    assert.notEqual(bypassTitleErr, null);

    // Assigned member CAN update status cleanly
    const { error: validStatusErr } = await clientB
      .from("tasks")
      .update({ status: "in_progress" })
      .eq("id", taskA!.id);
    assert.equal(validStatusErr, null);
  });
});
