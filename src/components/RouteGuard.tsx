"use client";

import NotFound from "@/app/not-found";
import { routeEnabled } from "@/lib/route-registry";
import { usePathname } from "next/navigation";

interface RouteGuardProps {
  children: React.ReactNode;
}

function isRouteEnabled(pathname: string) {
  return (
    pathname === "/access" ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    routeEnabled(pathname)
  );
}

/**
 * Keeps disabled routes out of the client navigation tree.
 * Password enforcement happens in src/proxy.ts before a protected page is rendered.
 */
export function RouteGuard({ children }: RouteGuardProps) {
  const pathname = usePathname() ?? "";
  return isRouteEnabled(pathname) ? children : <NotFound />;
}
