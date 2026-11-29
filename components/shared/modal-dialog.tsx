"use client";

import { useId } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface ModalDialogProps {
  open: boolean;
  title: string;
  description?: string;
  maxWidth?: "md" | "lg";
  onClose: () => void;
  children: React.ReactNode;
}

export function ModalDialog({
  open,
  title,
  description,
  maxWidth = "md",
  onClose,
  children,
}: ModalDialogProps) {
  const titleId = useId();
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <Card
        className={`max-h-[90dvh] w-full overflow-y-auto shadow-xl ${
          maxWidth === "lg" ? "max-w-lg" : "max-w-md"
        }`}
      >
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div className="space-y-1">
            <CardTitle id={titleId}>{title}</CardTitle>
            {description && <CardDescription>{description}</CardDescription>}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label="Close modal"
            onClick={onClose}
          >
            <X className="size-4" />
          </Button>
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </div>
  );
}
