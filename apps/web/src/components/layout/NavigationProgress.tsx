"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname } from "@/i18n/navigation";

/** Thin top progress bar so clicks feel instant while the next route compiles/loads. */
export function NavigationProgress() {
  const pathname = usePathname();
  const [active, setActive] = useState(false);
  const [, startTransition] = useTransition();

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("http") || href.startsWith("#") || href.startsWith("mailto:")) return;
      if (anchor.target === "_blank") return;
      // Same-path hash-only — ignore
      if (href === window.location.pathname) return;
      setActive(true);
      startTransition(() => {
        /* pathname effect below clears when route settles */
      });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [startTransition]);

  useEffect(() => {
    setActive(false);
  }, [pathname]);

  // Safety: clear stuck bar after 8s
  useEffect(() => {
    if (!active) return;
    const t = setTimeout(() => setActive(false), 8000);
    return () => clearTimeout(t);
  }, [active]);

  if (!active) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-0.5 overflow-hidden bg-transparent"
      aria-hidden
    >
      <div className="h-full w-1/3 animate-[nav-progress_1.1s_ease-in-out_infinite] bg-brass shadow-[0_0_8px_rgba(201,162,39,0.7)]" />
    </div>
  );
}
