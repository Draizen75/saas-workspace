"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/shared/brand-logo";

const SIDEBAR_STORAGE_KEY = "saas-workspace-sidebar-collapsed";

interface ResponsiveSidebarShellProps {
  headerTitle: string;
  headerRight: ReactNode;
  isFullBleed?: boolean;
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
  renderSidebar: (collapsed: boolean) => ReactNode;
  children: ReactNode;
}

/**
 * Shared responsive app shell providing:
 * - Desktop collapsible sidebar (w-60 <-> w-16) with persisted preference
 * - Mobile/tablet slide-over drawer with a dedicated top bar & non-overlapping close button
 */
export function ResponsiveSidebarShell({
  headerTitle,
  headerRight,
  isFullBleed = false,
  mobileOpen,
  onMobileOpenChange,
  renderSidebar,
  children,
}: ResponsiveSidebarShellProps) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        if (localStorage.getItem(SIDEBAR_STORAGE_KEY) === "1") {
          setCollapsed(true);
        }
      } catch {
        // Ignore storage errors
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onMobileOpenChange(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen, onMobileOpenChange]);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  return (
    <div
      className={cn(
        "flex bg-muted/25 text-foreground",
        isFullBleed ? "h-dvh overflow-hidden" : "min-h-screen"
      )}
    >
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 border-r border-border/70 bg-muted/30 transition-[width] duration-200 ease-out md:block",
          collapsed ? "w-16" : "w-60"
        )}
      >
        <div className="sticky top-0 flex h-screen flex-col">
          {collapsed ? (
            <div className="flex h-12 shrink-0 items-center justify-center border-b border-border/70 px-2">
              <button
                type="button"
                onClick={toggleCollapsed}
                aria-label="Expand sidebar"
                title="Expand sidebar"
                className="group/brand relative flex size-8 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-muted/70"
              >
                <BrandLogo
                  size={22}
                  className="transition-opacity duration-150 group-hover/brand:opacity-0 group-focus-visible/brand:opacity-0"
                />
                <PanelLeftOpen className="absolute size-4 text-foreground opacity-0 transition-opacity duration-150 group-hover/brand:opacity-100 group-focus-visible/brand:opacity-100" />
              </button>
            </div>
          ) : (
            <div className="group/brand flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border/70 px-3">
              <div className="flex min-w-0 items-center gap-2">
                <BrandLogo size={24} />
                <span className="truncate text-xs font-semibold tracking-tight">
                  SaaS Workspace
                </span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={toggleCollapsed}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="shrink-0 text-muted-foreground opacity-0 transition-opacity duration-150 hover:text-foreground group-hover/brand:opacity-100 focus-visible:opacity-100"
              >
                <PanelLeftClose className="size-4" />
              </Button>
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
            {renderSidebar(collapsed)}
          </div>
        </div>
      </aside>

      {/* Mobile & Tablet Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
            onClick={() => onMobileOpenChange(false)}
          />
          <aside className="relative z-50 flex h-full w-72 max-w-[85vw] flex-col border-r border-border bg-background shadow-2xl">
            <div className="flex h-12 shrink-0 items-center justify-between border-b border-border/70 px-3">
              <div className="flex min-w-0 items-center gap-2">
                <BrandLogo size={24} />
                <span className="truncate text-xs font-semibold tracking-tight">
                  SaaS Workspace
                </span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Close navigation"
                onClick={() => onMobileOpenChange(false)}
                className="shrink-0 text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </Button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {renderSidebar(false)}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col bg-background">
        <header className="sticky top-0 z-20 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border/70 bg-background/95 px-3 backdrop-blur-xs sm:px-6">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="md:hidden"
              onClick={() => onMobileOpenChange(true)}
              aria-label="Open navigation"
            >
              <Menu className="size-4" />
            </Button>
            <span className="truncate text-xs font-medium text-muted-foreground">
              {headerTitle}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {headerRight}
          </div>
        </header>

        <main
          className={cn(
            isFullBleed
              ? "flex min-h-0 flex-1 flex-col overflow-hidden"
              : "mx-auto w-full max-w-5xl flex-1 p-4 sm:p-6 lg:p-8"
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
