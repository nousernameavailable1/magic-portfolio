import { routeEnabled } from "./route-registry";

export function getReturnPath(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value[0] : value;
  const origin = "https://portfolio.invalid";
  if (
    !raw?.startsWith("/") ||
    raw.includes("\\") ||
    Array.from(raw).some((c) => c.charCodeAt(0) < 32)
  )
    return "/";
  try {
    const url = new URL(raw, origin);
    const path = decodeURIComponent(url.pathname);
    if (
      url.origin !== origin ||
      path.startsWith("//") ||
      path.includes("\\") ||
      !routeEnabled(path)
    )
      return "/";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/";
  }
}
