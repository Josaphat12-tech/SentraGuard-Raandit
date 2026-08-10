import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        safe: "bg-teal/15 text-teal-light ring-1 ring-inset ring-teal/20",
        threat: "bg-alert/15 text-alert-light ring-1 ring-inset ring-alert/20",
        warning: "bg-brass/15 text-brass-light ring-1 ring-inset ring-brass/20",
        neutral: "bg-base-elevated text-text-muted ring-1 ring-inset ring-base-elevated",
        live: "bg-teal/20 text-teal-light animate-pulse",
      },
    },
    defaultVariants: { variant: "neutral" },
  }
);

export function Badge({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, "safe" | "threat" | "warning" | "neutral"> = {
    processed: "safe",
    quarantined: "threat",
    ingested: "warning",
    production: "safe",
    evaluated: "warning",
    draft: "neutral",
    archived: "neutral",
    completed: "safe",
    running: "warning",
    failed: "threat",
  };
  return <Badge variant={map[status] ?? "neutral"}>{status}</Badge>;
}
