"use client";

import { useEffect, useRef, useState } from "react";
import { Hash, Send } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { Conversation, Message, TenantStatus } from "@/types/database";

export interface ChatMessage extends Message {
  senderName: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function ChatClient({
  tenantId,
  tenantStatus,
  conversation,
  currentUserId,
  initialMessages,
  senderNames,
}: {
  tenantId: string;
  tenantStatus: TenantStatus;
  conversation: Conversation;
  currentUserId: string;
  initialMessages: ChatMessage[];
  senderNames: Record<string, string>;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [content, setContent] = useState("");
  const [sending, setSending] = useState(false);
  const [realtimeStatus, setRealtimeStatus] = useState<string>("CONNECTING");
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;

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
            setMessages((prev) => {
              if (prev.some((m) => m.id === incoming.id)) {
                return prev;
              }
              return [
                ...prev,
                {
                  ...incoming,
                  senderName:
                    senderNames[incoming.sender_id] ??
                    incoming.sender_id.slice(0, 8),
                },
              ];
            });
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
  }, [conversation.id, senderNames]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) return;

    setSending(true);
    setError(null);

    try {
      const res = await fetch(
        `/api/tenants/${tenantId}/conversations/${conversation.id}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: trimmed }),
        }
      );

      const payload = await res.json();
      if (!res.ok) {
        setError(payload?.error?.message ?? "Failed to send message");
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
        if (prev.some((m) => m.id === created.id)) return prev;
        return [...prev, { ...created, senderName }];
      });
      setContent("");
    } catch {
      setError("Network error while sending message");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-[calc(100dvh-7.5rem)] min-h-[420px] flex-col gap-4 sm:h-[calc(100dvh-8.5rem)]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-1.5 text-2xl font-semibold tracking-[-0.02em]">
            <Hash className="size-5 text-muted-foreground" />
            {conversation.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            Organization-wide realtime channel persisted in PostgreSQL.
          </p>
        </div>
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

      {error && (
        <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-400">
          {error}
        </div>
      )}

      <Card className="flex min-h-0 flex-1 flex-col gap-0 overflow-hidden p-0">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No messages yet. Start the conversation below.
            </div>
          ) : (
            messages.map((msg) => {
              const isOwn = msg.sender_id === currentUserId;
              const author = isOwn ? "You" : msg.senderName;
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2.5 ${
                    isOwn ? "flex-row-reverse" : ""
                  }`}
                >
                  <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary text-[10px] font-semibold text-secondary-foreground">
                    {getInitials(msg.senderName || "U")}
                  </div>
                  <div
                    className={`flex max-w-[78%] flex-col gap-1 ${
                      isOwn ? "items-end" : "items-start"
                    }`}
                  >
                    <span className="text-[11px] text-muted-foreground">
                      <span className="font-medium text-foreground/80">
                        {author}
                      </span>{" "}
                      ·{" "}
                      {new Date(msg.created_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    <div
                      className={`rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                        isOwn
                          ? "rounded-tr-xs bg-primary text-primary-foreground"
                          : "rounded-tl-xs border border-border/70 bg-muted/40 text-foreground"
                      }`}
                    >
                      {msg.content}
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
          className="flex items-center gap-2 border-t border-border/70 bg-muted/20 p-3"
        >
          <Input
            placeholder={
              tenantStatus === "active"
                ? `Message #${conversation.name}...`
                : "Organization is suspended"
            }
            value={content}
            onChange={(e) => setContent(e.target.value)}
            disabled={tenantStatus !== "active" || sending}
            className="bg-background"
          />
          <Button
            type="submit"
            size="icon"
            disabled={tenantStatus !== "active" || sending || !content.trim()}
            aria-label="Send message"
          >
            <Send className="size-4" />
          </Button>
        </form>
      </Card>
    </div>
  );
}
