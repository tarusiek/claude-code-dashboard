"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Re-triggers a subtle fade-up on every route change (disabled under prefers-reduced-motion via CSS). */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="fade-up">
      {children}
    </div>
  );
}
