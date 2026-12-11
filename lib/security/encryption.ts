import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Message } from "@/types/database";

const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;
const DEK_BYTES = 32;

export interface WrappedDek {
  encrypted_dek: string;
  dek_iv: string;
  dek_auth_tag: string;
  key_version: number;
}

export interface EncryptedPayload {
  ciphertext: string;
  iv: string;
  auth_tag: string;
}

/**
 * Resolves the 32-byte Master Key (KEK) from MESSAGE_ENCRYPTION_KEY.
 * Supports 64-char hex, 44-char base64, or any passphrase (SHA-256 derived).
 */
export function resolveMasterKey(
  rawKey = process.env.MESSAGE_ENCRYPTION_KEY
): Buffer {
  const value = rawKey?.trim();
  if (value) {
    if (/^[0-9a-fA-F]{64}$/.test(value)) {
      return Buffer.from(value, "hex");
    }
    const base64Buf = Buffer.from(value, "base64");
    if (base64Buf.length === DEK_BYTES) {
      return base64Buf;
    }
    return createHash("sha256").update(value, "utf8").digest();
  }

  // Local development fallback so dev environments work without extra setup
  const fallbackSeed =
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "saas-workspace-local-dev-kek";
  return createHash("sha256")
    .update(`dev-kek:${fallbackSeed}`, "utf8")
    .digest();
}

export function wrapDek(dek: Buffer, kek: Buffer, keyVersion = 1): WrappedDek {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, kek, iv);
  const encrypted = Buffer.concat([cipher.update(dek), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    encrypted_dek: encrypted.toString("base64"),
    dek_iv: iv.toString("base64"),
    dek_auth_tag: authTag.toString("base64"),
    key_version: keyVersion,
  };
}

export function unwrapDek(
  wrapped: Pick<WrappedDek, "encrypted_dek" | "dek_iv" | "dek_auth_tag">,
  kek: Buffer
): Buffer {
  const decipher = createDecipheriv(
    ALGORITHM,
    kek,
    Buffer.from(wrapped.dek_iv, "base64")
  );
  decipher.setAuthTag(Buffer.from(wrapped.dek_auth_tag, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(wrapped.encrypted_dek, "base64")),
    decipher.final(),
  ]);
}

export function encryptMessage(
  plaintext: string,
  dek: Buffer
): EncryptedPayload {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, dek, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertext: encrypted.toString("base64"),
    iv: iv.toString("base64"),
    auth_tag: authTag.toString("base64"),
  };
}

export function decryptMessage(
  encrypted: EncryptedPayload,
  dek: Buffer
): string {
  const decipher = createDecipheriv(
    ALGORITHM,
    dek,
    Buffer.from(encrypted.iv, "base64")
  );
  decipher.setAuthTag(Buffer.from(encrypted.auth_tag, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encrypted.ciphertext, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

/**
 * Fetches or provisions a tenant's Data Encryption Key (DEK), wrapped with the
 * server's Master Key (KEK). Returns null if migration 0021 is not yet applied.
 */
export async function getOrCreateTenantDek(
  supabase: SupabaseClient,
  tenantId: string
): Promise<{ dek: Buffer; keyVersion: number } | null> {
  const kek = resolveMasterKey();

  const { data: existing, error: selectErr } = await supabase
    .from("tenant_encryption_keys")
    .select("encrypted_dek, dek_iv, dek_auth_tag, key_version")
    .eq("tenant_id", tenantId)
    .maybeSingle();

  if (selectErr) {
    const code = "code" in selectErr ? String(selectErr.code) : "";
    if (code === "42P01" || code === "PGRST205") {
      return null;
    }
    throw selectErr;
  }

  if (existing) {
    return {
      dek: unwrapDek(existing, kek),
      keyVersion: existing.key_version,
    };
  }

  const newDek = randomBytes(DEK_BYTES);
  const wrapped = wrapDek(newDek, kek, 1);

  const { error: insertErr } = await supabase
    .from("tenant_encryption_keys")
    .insert({
      tenant_id: tenantId,
      ...wrapped,
    });

  if (insertErr) {
    const code = "code" in insertErr ? String(insertErr.code) : "";
    // Handle concurrent first-message race by re-selecting the winning key
    if (code === "23505") {
      const { data: winner, error: retryErr } = await supabase
        .from("tenant_encryption_keys")
        .select("encrypted_dek, dek_iv, dek_auth_tag, key_version")
        .eq("tenant_id", tenantId)
        .single();
      if (retryErr) throw retryErr;
      return {
        dek: unwrapDek(winner, kek),
        keyVersion: winner.key_version,
      };
    }
    throw insertErr;
  }

  return { dek: newDek, keyVersion: wrapped.key_version };
}

/**
 * Decrypts encrypted message rows in memory for authorized API responses.
 * Preserves legacy plaintext rows and `[unsent]` messages cleanly.
 */
export async function decryptTenantMessages<T extends Message>(
  supabase: SupabaseClient,
  tenantId: string,
  messages: T[]
): Promise<T[]> {
  const hasEncrypted = messages.some(
    (m) => Boolean(m.ciphertext && m.iv && m.auth_tag) && !m.unsent_at
  );
  if (!hasEncrypted) return messages;

  const keyInfo = await getOrCreateTenantDek(supabase, tenantId);
  if (!keyInfo) return messages;

  return messages.map((m) => {
    if (m.unsent_at || !m.ciphertext || !m.iv || !m.auth_tag) {
      return m;
    }
    try {
      const plaintext = decryptMessage(
        {
          ciphertext: m.ciphertext,
          iv: m.iv,
          auth_tag: m.auth_tag,
        },
        keyInfo.dek
      );
      return {
        ...m,
        content: plaintext,
        ciphertext: null,
        iv: null,
        auth_tag: null,
      };
    } catch {
      return {
        ...m,
        content: "[unable to decrypt]",
        ciphertext: null,
        iv: null,
        auth_tag: null,
      };
    }
  });
}
