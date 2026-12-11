"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Hash, Send, Trash2, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { useToast } from "@/components/shared/toast-provider";
import { getInitials } from "@/lib/utils/format";
import type {
  Conversation,
  Message,
  TenantStatus,
} from "@/types/database";

export interface ChatMessage extends Message {
  senderName: string;
  optimistic?: boolean;
  failed?: boolean;
}

function formatDayLabel(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function subscribeStorage(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

export function ChatClient({
  tenantId,
  tenantStatus,
  conversation,
  currentUserId,
  memberCount,
  initialMessages,
  senderNames,
}: {
  tenantId: string;
  tenantStatus: TenantStatus;
  conversation: Conversation;
  currentUserId: string;
  memberCount: number;
  initialMessages: ChatMessage[];
  senderNames: Record<string, string>;
}) {
  const { toast } = useToast();
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [sessionHiddenIds, setSessionHiddenIds] = useState<string[]>([]);
  const [content, setContent] = useState("");
  const [realtimeStatus, setRealtimeStatus] = useState<string>("CONNECTING");
  const [pendingDelete, setPendingDelete] = useState<{
    id: string;
    isOwn: boolean;
  } | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const hiddenStorageKey = `hidden_msgs:${currentUserId}:${conversation.id}`;

  function clearLongPress() {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    touchStartRef.current = null;
  }

  function startLongPress(
    e: React.PointerEvent<HTMLDivElement>,
    messageId: string,
    isOwn: boolean,
    allowed: boolean
  ) {
    if (!allowed || e.pointerType === "mouse") return;
    clearLongPress();
    touchStartRef.current = { x: e.clientX, y: e.clientY };
    longPressTimerRef.current = setTimeout(() => {
      longPressTimerRef.current = null;
      touchStartRef.current = null;
      setPendingDelete({ id: messageId, isOwn });
    }, 450);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!touchStartRef.current) return;
    const dx = Math.abs(e.clientX - touchStartRef.current.x);
    const dy = Math.abs(e.clientY - touchStartRef.current.y);
    if (dx > 10 || dy > 10) {
      clearLongPress();
    }
  }

  useEffect(() => {
    return () => clearLongPress();
  }, []);

  const storedHiddenRaw = useSyncExternalStore(
    subscribeStorage,
    () => window.localStorage.getItem(hiddenStorageKey) ?? "[]",
    () => "[]"
  );

  const visibleMessages = useMemo(() => {
    const hidden = new Set<string>(sessionHiddenIds);
    try {
      for (const id of JSON.parse(storedHiddenRaw) as string[]) {
        hidden.add(id);
      }
    } catch {
      // Ignore malformed localStorage entries
    }
    return hidden.size === 0
      ? messages
      : messages.filter((m) => !hidden.has(m.id));
  }, [messages, sessionHiddenIds, storedHiddenRaw]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [visibleMessages.length]);

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function refreshDecryptedMessages() {
      try {
        const res = await fetch(
          `/api/tenants/${tenantId}/conversations/${conversation.id}/messages`
        );
        if (!res.ok || !active) return;
        const payload = await res.json();
        const rows = (payload?.data ?? []) as Array<
          Message & {
            sender?: { full_name?: string; email?: string | null } | null;
          }
        >;
        if (!active) return;
        setMessages((prev) => {
          const pendingOptimistic = prev.filter((m) => m.optimistic || m.failed);
          const decrypted: ChatMessage[] = rows.map((row) => ({
            ...row,
            senderName:
              row.sender?.full_name?.trim() ||
              row.sender?.email ||
              senderNames[row.sender_id] ||
              row.sender_id.slice(0, 8),
          }));
          return [...decrypted, ...pendingOptimistic];
        });
      } catch {
        // Ignore transient network errors during realtime refresh
      }
    }

    if (
      initialMessages.some(
        (m) =>
          !m.unsent_at &&
          (m.content === "[encrypted]" || Boolean(m.ciphertext))
      )
    ) {
      void refreshDecryptedMessages();
    }

    async function connectRealtime() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!active) return;

      if (session?.access_token) {
        await supabase.realtime.setAuth(session.access_token);
      }

      if (!active) return;

      channel = supabase
        .channel(`tenant-messages:${conversation.id}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "messages",
            filter: `conversation_id=eq.${conversation.id}`,
          },
          (payload) => {
            const incoming = payload.new as Message;
            if (
              !incoming.unsent_at &&
              (incoming.content === "[encrypted]" ||
                Boolean(incoming.ciphertext))
            ) {
              void refreshDecryptedMessages();
              return;
            }
            setMessages((prev) => {
              if (prev.some((m) => m.id === incoming.id)) {
                return prev;
              }
              const nextMsg: ChatMessage = {
                ...incoming,
                senderName:
                  senderNames[incoming.sender_id] ??
                  incoming.sender_id.slice(0, 8),
              };
              if (incoming.sender_id === currentUserId) {
                const optIdx = prev.findIndex(
                  (m) => m.optimistic && m.content === incoming.content
                );
                if (optIdx !== -1) {
                  const copy = [...prev];
                  copy[optIdx] = nextMsg;
                  return copy;
                }
              }
              return [...prev, nextMsg];
            });
          }
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "messages",
            filter: `conversation_id=eq.${conversation.id}`,
          },
          (payload) => {
            const updated = payload.new as Message;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === updated.id
                  ? {
                      ...m,
                      ...updated,
                    }
                  : m
              )
            );
          }
        )
        .on(
          "postgres_changes",
          {
            event: "DELETE",
            schema: "public",
            table: "messages",
            filter: `conversation_id=eq.${conversation.id}`,
          },
          (payload) => {
            const deletedId = (payload.old as { id?: string })?.id;
            if (deletedId) {
              setMessages((prev) => prev.filter((m) => m.id !== deletedId));
            }
          }
        )
        .subscribe((status) => {
          if (active) {
            setRealtimeStatus(status);
          }
        });
    }

    void connectRealtime();

    return () => {
      active = false;
      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [conversation.id, currentUserId, initialMessages, senderNames, tenantId]);

  async function sendMessage(text: string, retryTempId?: string) {
    const tempId = retryTempId ?? `optimistic-${crypto.randomUUID()}`;

    if (retryTempId) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === retryTempId ? { ...m, optimistic: true, failed: false } : m
        )
      );
    } else {
      setContent("");
      const optimisticMsg: ChatMessage = {
        id: tempId,
        tenant_id: tenantId,
        conversation_id: conversation.id,
        sender_id: currentUserId,
        content: text,
        created_at: new Date().toISOString(),
        senderName: senderNames[currentUserId] ?? "You",
        optimistic: true,
      };
      setMessages((prev) => [...prev, optimisticMsg]);
    }

    try {
      const res = await fetch(
        `/api/tenants/${tenantId}/conversations/${conversation.id}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: text }),
        }
      );

      const payload = await res.json();
      if (!res.ok) {
        toast.error(
          "Failed to send message",
          payload?.error?.message ?? undefined
        );
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempId ? { ...m, optimistic: false, failed: true } : m
          )
        );
        return;
      }

      const created = payload.data as Message & {
        sender?: { full_name?: string; email?: string | null };
      };
      const senderName =
        created.sender?.full_name?.trim() ||
        created.sender?.email ||
        senderNames[created.sender_id] ||
        "You";

      setMessages((prev) => {
        const alreadyInserted = prev.some((m) => m.id === created.id);
        if (alreadyInserted) {
          return prev.filter((m) => m.id !== tempId);
        }
        const hasTemp = prev.some((m) => m.id === tempId);
        if (hasTemp) {
          return prev.map((m) =>
            m.id === tempId ? { ...created, senderName } : m
          );
        }
        return [...prev, { ...created, senderName }];
      });
    } catch {
      toast.error("Network error", "Could not send message.");
      setMessages((prev) =>
        prev.map((m) =>
          m.id === tempId ? { ...m, optimistic: false, failed: true } : m
        )
      );
    }
  }

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed || tenantStatus !== "active") return;
    void sendMessage(trimmed);
  }

  async function confirmDeleteMessage() {
    if (!pendingDelete) return;
    const { id: messageId, isOwn } = pendingDelete;
    setPendingDelete(null);

    const previousMessages = messages;

    if (!isOwn) {
      setSessionHiddenIds((prev) =>
        prev.includes(messageId) ? prev : [...prev, messageId]
      );
      try {
        const raw = window.localStorage.getItem(hiddenStorageKey);
        const list = raw ? (JSON.parse(raw) as string[]) : [];
        if (!list.includes(messageId)) {
          list.push(messageId);
          window.localStorage.setItem(hiddenStorageKey, JSON.stringify(list));
        }
      } catch {
        // Ignore localStorage quota/availability errors
      }
    } else {
      const optimisticUnsentAt = new Date().toISOString();
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? { ...m, unsent_at: optimisticUnsentAt, content: "[unsent]" }
            : m
        )
      );
    }

    try {
      const res = await fetch(
        `/api/tenants/${tenantId}/conversations/${conversation.id}/messages/${messageId}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const payload = await res.json();
        const msg = payload?.error?.message ?? "Failed to delete message";
        toast.error("Action failed", msg);
        if (!isOwn) {
          setSessionHiddenIds((prev) => prev.filter((id) => id !== messageId));
        } else {
          setMessages(previousMessages);
        }
        return;
      }

      if (isOwn) {
        const payload = await res.json();
        const unsentAt = payload?.data?.unsent_at as string | undefined;
        if (unsentAt) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === messageId ? { ...m, unsent_at: unsentAt } : m
            )
          );
        }
      }
    } catch {
      toast.error("Network error", "Could not delete message.");
      if (!isOwn) {
        setSessionHiddenIds((prev) => prev.filter((id) => id !== messageId));
      } else {
        setMessages(previousMessages);
      }
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-4 py-3 sm:px-6">
        <div>
          <h1 className="flex items-center gap-0.5 text-xl font-semibold tracking-[-0.02em] sm:text-2xl">
            <Hash className="size-5 text-muted-foreground" />
            <span>{conversation.name}</span>
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Organization-wide realtime channel persisted in PostgreSQL.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="tabular-nums">
            <Users className="size-3" />
            {memberCount} {memberCount === 1 ? "member" : "members"}
          </Badge>
          <Badge
            variant={realtimeStatus === "SUBSCRIBED" ? "success" : "secondary"}
          >
            <span
              className={`size-1.5 rounded-full ${
                realtimeStatus === "SUBSCRIBED"
                  ? "bg-emerald-500 animate-pulse"
                  : "bg-muted-foreground"
              }`}
            />
            {realtimeStatus === "SUBSCRIBED" ? "Live" : realtimeStatus}
          </Badge>
        </div>
      </div>

      <div className="flex-1 space-y-1.5 overflow-y-auto px-4 py-4 sm:px-6">
          {visibleMessages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-1.5 text-center">
              <div className="flex size-10 items-center justify-center rounded-xl border bg-muted/40 text-muted-foreground">
                <Hash className="size-5" />
              </div>
              <p className="text-sm font-medium">
                Welcome to #{conversation.name}
              </p>
              <p className="text-xs text-muted-foreground">
                No messages yet. Send the first message below.
              </p>
            </div>
          ) : (
            visibleMessages.map((msg, idx) => {
              const prev = idx > 0 ? visibleMessages[idx - 1] : null;
              const msgDate = new Date(msg.created_at);
              const prevDate = prev ? new Date(prev.created_at) : null;

              const showDateDivider =
                !prevDate ||
                msgDate.toDateString() !== prevDate.toDateString();

              const isGrouped =
                !showDateDivider &&
                prev !== null &&
                prev.sender_id === msg.sender_id &&
                msgDate.getTime() - prevDate!.getTime() < 5 * 60 * 1000;

              const isOwn = msg.sender_id === currentUserId;
              const isUnsent = Boolean(msg.unsent_at);
              const author = isOwn ? "You" : msg.senderName;
              const canDelete =
                tenantStatus === "active" &&
                !msg.optimistic &&
                !msg.failed &&
                !(isOwn && isUnsent);

              return (
                <div key={msg.id}>
                  {showDateDivider && (
                    <div className="my-3 flex items-center gap-3">
                      <div className="h-px flex-1 bg-border/70" />
                      <span className="rounded-full border border-border/70 bg-muted/40 px-2.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                        {formatDayLabel(msg.created_at)}
                      </span>
                      <div className="h-px flex-1 bg-border/70" />
                    </div>
                  )}

                  <div
                    className={`group flex items-start gap-2.5 ${
                      isOwn ? "flex-row-reverse" : ""
                    } ${isGrouped ? "mt-0.5" : "mt-3"}`}
                  >
                    {isGrouped ? (
                      <div className="w-7 shrink-0" />
                    ) : (
                      <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-[10px] font-semibold text-accent-foreground">
                        {getInitials(msg.senderName || "U")}
                      </div>
                    )}

                    <div
                      className={`flex max-w-[78%] flex-col gap-1 ${
                        isOwn ? "items-end" : "items-start"
                      }`}
                    >
                      {!isGrouped && (
                        <span className="text-[11px] text-muted-foreground">
                          <span className="font-medium text-foreground/85">
                            {author}
                          </span>{" "}
                          ·{" "}
                          {msgDate.toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      )}
                      <div
                        className={`flex items-center gap-1.5 ${
                          isOwn ? "flex-row-reverse" : ""
                        }`}
                      >
                        {isUnsent ? (
                          <div
                            onPointerDown={(e) =>
                              startLongPress(e, msg.id, isOwn, canDelete)
                            }
                            onPointerUp={clearLongPress}
                            onPointerCancel={clearLongPress}
                            onPointerMove={handlePointerMove}
                            onContextMenu={(e) => {
                              if (!canDelete) return;
                              e.preventDefault();
                              clearLongPress();
                              setPendingDelete({ id: msg.id, isOwn });
                            }}
                            className={`rounded-2xl border border-dashed border-border/80 px-3.5 py-2 text-xs italic text-muted-foreground ${
                              isOwn ? "rounded-tr-xs" : "rounded-tl-xs"
                            } ${canDelete ? "select-none sm:select-text" : ""}`}
                          >
                            {isOwn
                              ? "You unsent a message"
                              : `${msg.senderName} unsent a message`}
                          </div>
                        ) : (
                          <div
                            onPointerDown={(e) =>
                              startLongPress(e, msg.id, isOwn, canDelete)
                            }
                            onPointerUp={clearLongPress}
                            onPointerCancel={clearLongPress}
                            onPointerMove={handlePointerMove}
                            onContextMenu={(e) => {
                              if (!canDelete) return;
                              e.preventDefault();
                              clearLongPress();
                              setPendingDelete({ id: msg.id, isOwn });
                            }}
                            className={`rounded-2xl px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words transition-all ${
                              isOwn
                                ? "rounded-tr-xs bg-primary text-primary-foreground"
                                : "rounded-tl-xs border border-border/70 bg-muted/45 text-foreground"
                            } ${
                              canDelete
                                ? "select-none active:scale-[0.98] sm:select-text sm:active:scale-100"
                                : ""
                            } ${msg.optimistic ? "opacity-70" : ""} ${
                              msg.failed ? "border border-rose-500/60" : ""
                            }`}
                          >
                            {msg.content}
                          </div>
                        )}
                        {canDelete && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            onClick={() =>
                              setPendingDelete({ id: msg.id, isOwn })
                            }
                            aria-label={
                              isOwn ? "Unsend message" : "Delete for me"
                            }
                            title={
                              isOwn
                                ? "Unsend message for everyone"
                                : "Delete for me only"
                            }
                            className="hidden opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100 sm:inline-flex"
                          >
                            <Trash2 className="size-3 text-muted-foreground hover:text-destructive" />
                          </Button>
                        )}
                      </div>
                      {msg.optimistic && (
                        <span className="text-[10px] text-muted-foreground">
                          Sending...
                        </span>
                      )}
                      {msg.failed && (
                        <div className="flex items-center gap-1 text-[10px] text-rose-500">
                          <span>Failed to send</span>
                          <Button
                            type="button"
                            variant="link"
                            size="xs"
                            onClick={() => void sendMessage(msg.content, msg.id)}
                            className="h-auto px-1 py-0 text-[10px] text-rose-500"
                          >
                            Retry
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            onClick={() =>
                              setMessages((prev) =>
                                prev.filter((m) => m.id !== msg.id)
                              )
                            }
                            className="h-auto px-1 py-0 text-[10px] text-muted-foreground hover:text-foreground"
                          >
                            Dismiss
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={handleSend}
          className="flex items-center gap-2 border-t border-border/70 bg-muted/20 px-4 py-3 sm:px-6"
        >
          <Input
            placeholder={
              tenantStatus === "active"
                ? `Message #${conversation.name}...`
                : "Organization is suspended"
            }
            value={content}
            onChange={(e) => setContent(e.target.value)}
            disabled={tenantStatus !== "active"}
            className="bg-background"
          />
          <Button
            type="submit"
            size="icon"
            disabled={tenantStatus !== "active" || !content.trim()}
            aria-label="Send message"
          >
            <Send className="size-4" />
          </Button>
        </form>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={
          pendingDelete?.isOwn
            ? "Unsend this message?"
            : "Delete message for you?"
        }
        description={
          pendingDelete?.isOwn
            ? "This will unsend your message for everyone in this channel. Members will see that a message was unsent."
            : "This will remove the message only from your view. The sender and other members will still see it."
        }
        confirmLabel={
          pendingDelete?.isOwn ? "Unsend message" : "Delete for me"
        }
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDeleteMessage}
      />
    </div>
  );
}
