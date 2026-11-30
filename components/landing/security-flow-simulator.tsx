"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Database,
  Lock,
  Play,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Waypoints,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Scenario = "valid" | "attack";

interface Gate {
  id: string;
  label: string;
  sub: string;
  icon: typeof Waypoints;
  validNote: string;
  attackNote: string;
  failsOnAttack?: boolean;
}

const GATES: Gate[] = [
  {
    id: "proxy",
    label: "1. Edge Proxy",
    sub: "Session refresh & cookie validation",
    icon: Waypoints,
    validNote: "JWT refreshed · passes to route",
    attackNote: "Authenticated user session present",
  },
  {
    id: "auth",
    label: "2. Server Auth",
    sub: "supabase.auth.getUser()",
    icon: UserCheck,
    validNote: "User verified · uid=u_84a1",
    attackNote: "User verified · uid=u_84a1 (Org A)",
  },
  {
    id: "rbac",
    label: "3. Tenant RBAC",
    sub: "tenant_memberships lookup",
    icon: Lock,
    validNote: "Member of Org A · role=member",
    attackNote: "No membership for Org B · HTTP 403",
    failsOnAttack: true,
  },
  {
    id: "rls",
    label: "4. Postgres RLS & FK",
    sub: "auth.uid() + composite FK",
    icon: Database,
    validNote: "200 OK · scoped rows returned",
    attackNote: "Defense-in-depth: 0 rows / FK denied",
    failsOnAttack: true,
  },
];

export function SecurityFlowSimulator() {
  const [scenario, setScenario] = useState<Scenario>("valid");
  const [step, setStep] = useState<number>(4);

  useEffect(() => {
    const maxStep = scenario === "attack" ? 3 : 4;
    if (step >= maxStep) return;
    const timer = setTimeout(() => {
      setStep((s) => s + 1);
    }, 420);
    return () => clearTimeout(timer);
  }, [step, scenario]);

  function runScenario(next: Scenario) {
    setScenario(next);
    setStep(1);
  }

  return (
    <Card className="mt-8 overflow-hidden border-border/80 bg-background p-4 sm:p-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border/70 pb-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Interactive Request Inspector
            </span>
            <Badge
              variant={scenario === "valid" ? "success" : "destructive"}
              className="text-[10px]"
            >
              {scenario === "valid" ? "200 OK · Scoped" : "403 Forbidden · Blocked"}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            Test how an API request travels through every tenant isolation gate.
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
          <Button
            type="button"
            size="sm"
            variant={scenario === "valid" ? "default" : "outline"}
            onClick={() => runScenario("valid")}
            className="w-full gap-1.5 text-xs sm:w-auto"
          >
            <Play className="size-3" />
            Valid Tenant Request
          </Button>
          <Button
            type="button"
            size="sm"
            variant={scenario === "attack" ? "destructive" : "outline"}
            onClick={() => runScenario("attack")}
            className="w-full gap-1.5 text-xs sm:w-auto"
          >
            <ShieldAlert className="size-3" />
            Cross-Tenant Attempt
          </Button>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {GATES.map((gate, index) => {
          const gateNum = index + 1;
          const reached = step >= gateNum;
          const isBlockedHere =
            scenario === "attack" && reached && gate.failsOnAttack;
          const isPassedHere = reached && !isBlockedHere;
          const Icon = gate.icon;

          return (
            <div
              key={gate.id}
              className={cn(
                "relative rounded-xl border p-3.5 transition-all duration-300",
                isBlockedHere
                  ? "border-destructive/60 bg-destructive/5 shadow-xs"
                  : isPassedHere
                  ? "border-emerald-600/35 bg-emerald-500/[0.06] shadow-xs dark:border-emerald-500/40 dark:bg-emerald-500/[0.04]"
                  : "border-border/70 bg-muted/20 opacity-65"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={cn(
                    "flex size-8 items-center justify-center rounded-lg transition-colors",
                    isBlockedHere
                      ? "bg-destructive/15 text-destructive"
                      : isPassedHere
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  <Icon className="size-4" />
                </div>

                {isBlockedHere ? (
                  <ShieldAlert className="size-4 text-destructive" />
                ) : isPassedHere ? (
                  <CheckCircle2 className="size-4 text-emerald-500" />
                ) : (
                  <ShieldCheck className="size-4 text-muted-foreground/40" />
                )}
              </div>

              <p className="mt-3 text-xs font-semibold">{gate.label}</p>
              <p className="text-[11px] text-muted-foreground">{gate.sub}</p>

              <p
                className={cn(
                  "mt-2.5 rounded-md px-2 py-1 text-[11px] font-medium",
                  isBlockedHere
                    ? "bg-destructive/10 text-destructive"
                    : isPassedHere
                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "bg-muted/50 text-muted-foreground"
                )}
              >
                {reached
                  ? scenario === "valid"
                    ? gate.validNote
                    : gate.attackNote
                  : "Waiting for upstream gate..."}
              </p>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
