import { cache } from "react";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { UnauthorizedError } from "@/lib/errors/app-error";
import type { Profile } from "@/types/database";

export interface AuthContext {
  supabase: SupabaseClient;
  user: User;
}

/**
 * Resolves the currently authenticated user by validating the JWT with
 * Supabase Auth (`getUser()`), never trusting unverified cookie payloads.
 * Deduplicated per-request via React `cache()`.
 */
export const getAuthenticatedUser = cache(
  async (): Promise<AuthContext | null> => {
    await connection();
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return null;
    }

    return { supabase, user };
  }
);

/**
 * Requires an authenticated user or throws UnauthorizedError (HTTP 401).
 */
export async function requireAuth(): Promise<AuthContext> {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    throw new UnauthorizedError("Authentication required");
  }
  return auth;
}

/**
 * Fetches the authenticated user's profile and platform super-admin flag.
 * Deduplicated per-request via React `cache()`.
 */
export const getCurrentUserProfile = cache(
  async (): Promise<{
    user: User;
    profile: Profile | null;
    isSuperAdmin: boolean;
  } | null> => {
    const auth = await getAuthenticatedUser();
    if (!auth) {
      return null;
    }

    const [{ data: profile }, { data: platformRole }] = await Promise.all([
      auth.supabase
        .from("profiles")
        .select("*")
        .eq("id", auth.user.id)
        .maybeSingle<Profile>(),
      auth.supabase
        .from("platform_roles")
        .select("role")
        .eq("user_id", auth.user.id)
        .eq("role", "super_admin")
        .maybeSingle(),
    ]);

    return {
      user: auth.user,
      profile,
      isSuperAdmin: Boolean(platformRole),
    };
  }
);
