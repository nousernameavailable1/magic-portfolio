"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

export function VisitorTracker() {
  const path = usePathname();
  useEffect(() => {
    if (!path || path.startsWith("/admin")) return;
    void fetch("/api/visits", {
      method: "POST",
      cache: "no-store",
      credentials: "same-origin",
    }).catch(() => {});
  }, [path]);

  return null;
}
