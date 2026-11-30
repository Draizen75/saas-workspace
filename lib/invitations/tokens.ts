import { createHash, createHmac, randomBytes } from "node:crypto";

/**
 * Generates a high-entropy URL-safe invitation token and its cryptographic hash.
 * Only `tokenHash` is persisted in PostgreSQL; `token` is shared once in the invite URL.
 */
export function generateInviteToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString("base64url");
  return {
    token,
    tokenHash: hashInviteToken(token),
  };
}

/**
 * Computes a deterministic digest for an invitation token.
 * Uses HMAC-SHA256 when `INVITE_TOKEN_SECRET` is configured, otherwise SHA-256.
 */
export function hashInviteToken(token: string): string {
  const secret = process.env.INVITE_TOKEN_SECRET?.trim();
  if (secret) {
    return createHmac("sha256", secret).update(token).digest("hex");
  }
  return createHash("sha256").update(token).digest("hex");
}
