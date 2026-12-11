import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import {
  decryptMessage,
  decryptTenantMessages,
  encryptMessage,
  resolveMasterKey,
  unwrapDek,
  wrapDek,
} from "@/lib/security/encryption";
import type { Message } from "@/types/database";

describe("Server-Side Envelope Encryption (AES-256-GCM)", () => {
  it("resolves 32-byte master keys from hex, base64, or passphrase", () => {
    const hexKey = resolveMasterKey("a".repeat(64));
    assert.equal(hexKey.length, 32);

    const b64Key = resolveMasterKey(randomBytes(32).toString("base64"));
    assert.equal(b64Key.length, 32);

    const passKey = resolveMasterKey("my-secret-passphrase");
    assert.equal(passKey.length, 32);
  });

  it("wraps and unwraps a tenant DEK and rejects wrong master key", () => {
    const kek = resolveMasterKey("01".repeat(32));
    const wrongKek = resolveMasterKey("02".repeat(32));
    const dek = randomBytes(32);

    const wrapped = wrapDek(dek, kek, 1);
    const unwrapped = unwrapDek(wrapped, kek);
    assert.deepEqual(unwrapped, dek);

    assert.throws(() => unwrapDek(wrapped, wrongKek));
  });

  it("encrypts and decrypts messages with unique random IVs per message", () => {
    const dek = randomBytes(32);
    const plaintext = "Confidential tenant message: ₱10,000 approved!";

    const first = encryptMessage(plaintext, dek);
    const second = encryptMessage(plaintext, dek);

    assert.notEqual(first.iv, second.iv);
    assert.notEqual(first.ciphertext, second.ciphertext);

    assert.equal(decryptMessage(first, dek), plaintext);
    assert.equal(decryptMessage(second, dek), plaintext);
  });

  it("rejects tampered ciphertext or wrong DEK", () => {
    const dek = randomBytes(32);
    const otherDek = randomBytes(32);
    const encrypted = encryptMessage("Secret payload", dek);

    const tampered = {
      ...encrypted,
      ciphertext: Buffer.from("tampered-bytes").toString("base64"),
    };

    assert.throws(() => decryptMessage(tampered, dek));
    assert.throws(() => decryptMessage(encrypted, otherDek));
  });

  it("decrypts encrypted rows while preserving legacy and unsent messages", async () => {
    const kek = resolveMasterKey();
    const dek = randomBytes(32);
    const wrapped = wrapDek(dek, kek, 1);
    const encrypted = encryptMessage("Hello encrypted world", dek);

    const mockSupabase = {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: wrapped, error: null }),
          }),
        }),
      }),
    };

    const rows: Message[] = [
      {
        id: "1",
        tenant_id: "t1",
        conversation_id: "c1",
        sender_id: "u1",
        content: "Legacy plaintext message",
        created_at: "2026-12-01T00:00:00Z",
      },
      {
        id: "2",
        tenant_id: "t1",
        conversation_id: "c1",
        sender_id: "u1",
        content: "[unsent]",
        unsent_at: "2026-12-01T00:01:00Z",
        created_at: "2026-12-01T00:00:30Z",
      },
      {
        id: "3",
        tenant_id: "t1",
        conversation_id: "c1",
        sender_id: "u1",
        content: "[encrypted]",
        ciphertext: encrypted.ciphertext,
        iv: encrypted.iv,
        auth_tag: encrypted.auth_tag,
        key_version: 1,
        created_at: "2026-12-01T00:02:00Z",
      },
    ];

    const result = await decryptTenantMessages(
      mockSupabase as never,
      "t1",
      rows
    );

    assert.equal(result[0].content, "Legacy plaintext message");
    assert.equal(result[1].content, "[unsent]");
    assert.equal(result[2].content, "Hello encrypted world");
    assert.equal(result[2].ciphertext, null);
  });
});
