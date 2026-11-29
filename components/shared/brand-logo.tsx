import Image from "next/image";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  size?: number;
  className?: string;
}

/**
 * Renders the cropped SaaS Workspace hexagonal app icon at exact square dimensions.
 */
export function BrandLogo({ size = 28, className }: BrandLogoProps) {
  return (
    <Image
      src="/logo-icon.png"
      alt="SaaS Workspace logo"
      width={size}
      height={size}
      className={cn("shrink-0 rounded-lg object-cover shadow-xs", className)}
      priority
    />
  );
}
