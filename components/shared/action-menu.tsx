"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MoreVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ActionMenuItem =
  | {
      type?: "button";
      key?: string;
      label: string;
      icon?: React.ReactNode;
      onClick: () => void;
      destructive?: boolean;
      disabled?: boolean;
      hidden?: boolean;
    }
  | {
      type: "link";
      key?: string;
      label: string;
      icon?: React.ReactNode;
      href: string;
      hidden?: boolean;
    }
  | {
      type: "divider";
      key?: string;
      hidden?: boolean;
    };

interface ActionMenuProps {
  label: string;
  items: ActionMenuItem[];
  menuClassName?: string;
  direction?: "down" | "up";
}

export function ActionMenu({
  label,
  items,
  menuClassName = "w-44",
  direction = "down",
}: ActionMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const visibleItems = items.filter((item) => !item.hidden);
  if (visibleItems.length === 0) return null;

  return (
    <div
      ref={containerRef}
      className="relative shrink-0"
      onClick={(e) => e.stopPropagation()}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={`Actions for ${label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <MoreVertical className="size-4" />
      </Button>

      {open && (
        <div
          role="menu"
          aria-label={`Options for ${label}`}
          className={cn(
            "absolute right-0 z-30 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg",
            direction === "up" ? "bottom-full mb-1" : "top-full mt-1",
            menuClassName
          )}
        >
          {visibleItems.map((item, idx) => {
            if (item.type === "divider") {
              return (
                <div
                  key={item.key ?? `divider-${idx}`}
                  className="my-1 h-px bg-border/70"
                />
              );
            }

            if (item.type === "link") {
              return (
                <Link
                  key={item.key ?? item.label}
                  role="menuitem"
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-muted"
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              );
            }

            return (
              <button
                key={item.key ?? item.label}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false);
                  item.onClick();
                }}
                className={cn(
                  "flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors disabled:pointer-events-none disabled:opacity-50",
                  item.destructive
                    ? "text-destructive hover:bg-destructive/10"
                    : "hover:bg-muted"
                )}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
