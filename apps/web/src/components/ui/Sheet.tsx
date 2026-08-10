"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export function Sheet({ open, onOpenChange, children }: Dialog.DialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {children}
    </Dialog.Root>
  );
}

export function SheetTrigger({ className, ...props }: Dialog.DialogTriggerProps) {
  return <Dialog.Trigger className={className} {...props} />;
}

export function SheetContent({
  side = "left",
  className,
  children,
  title,
}: {
  side?: "left" | "right" | "bottom";
  className?: string;
  children: React.ReactNode;
  title?: string;
}) {
  const sideClasses = {
    left: "inset-y-0 start-0 h-full w-[min(320px,85vw)] border-e animate-slide-in-left",
    right: "inset-y-0 end-0 h-full w-[min(320px,85vw)] border-s animate-slide-in-right",
    bottom: "inset-x-0 bottom-0 max-h-[85vh] rounded-t-2xl border-t animate-slide-in-up",
  };

  return (
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out" />
      <Dialog.Content
        className={cn(
          "fixed z-50 flex flex-col bg-base-surface shadow-2xl focus:outline-none",
          sideClasses[side],
          className
        )}
      >
        <div className="flex items-center justify-between border-b border-base-elevated/50 p-4">
          {title && <Dialog.Title className="font-display font-semibold">{title}</Dialog.Title>}
          <Dialog.Close className="ms-auto rounded-lg p-2 text-text-muted hover:bg-base-elevated hover:text-text-primary">
            <X className="h-5 w-5" />
            <span className="sr-only">Close</span>
          </Dialog.Close>
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </Dialog.Content>
    </Dialog.Portal>
  );
}
