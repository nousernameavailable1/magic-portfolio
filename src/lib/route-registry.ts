export type PublicRoute = {
  path: string;
  label: string;
  parent?: string;
  enabled?: boolean;
  listedByDefault?: boolean;
  indexable?: boolean;
  navigation?: "primary" | "secondary" | "more";
  lockedByDefault: boolean;
};

const definitions: PublicRoute[] = [
  { path: "/", navigation: "primary", label: "Home", lockedByDefault: false },
  { path: "/about", navigation: "primary", label: "About", lockedByDefault: true },
  { path: "/blog", navigation: "primary", label: "Blog", lockedByDefault: true },
  { path: "/notes", navigation: "secondary", label: "Notes", lockedByDefault: true },
  { path: "/blog/blog", label: "Blog post: Blog", parent: "/blog", lockedByDefault: true },
  {
    path: "/blog/components",
    label: "Blog post: Components",
    parent: "/blog",
    lockedByDefault: true,
  },
  { path: "/blog/content", label: "Blog post: Content", parent: "/blog", lockedByDefault: true },
  {
    path: "/blog/localization",
    label: "Blog post: Localization",
    parent: "/blog",
    lockedByDefault: true,
  },
  { path: "/blog/pages", label: "Blog post: Pages", parent: "/blog", lockedByDefault: true },
  {
    path: "/blog/password",
    label: "Blog post: Password",
    parent: "/blog",
    lockedByDefault: true,
  },
  {
    path: "/blog/quick-start",
    label: "Blog post: Quick start",
    parent: "/blog",
    lockedByDefault: true,
  },
  { path: "/blog/seo", label: "Blog post: SEO", parent: "/blog", lockedByDefault: true },
  {
    path: "/blog/styling",
    label: "Blog post: Styling",
    parent: "/blog",
    lockedByDefault: true,
  },
  { path: "/blog/work", label: "Blog post: Work", parent: "/blog", lockedByDefault: true },
  { path: "/projects", navigation: "primary", label: "Projects", lockedByDefault: true },
  {
    path: "/projects/self-hosted-vpn",
    label: "Project: Self hosted VPN",
    parent: "/projects",
    lockedByDefault: true,
  },
  {
    path: "/projects/magic-portfolio",
    label: "Project: Magic Portfolio",
    parent: "/projects",
    lockedByDefault: true,
  },
  {
    path: "/projects/simple-portfolio-builder",
    label: "Project: Portfolio builder",
    parent: "/projects",
    lockedByDefault: true,
  },
  { path: "/gallery", navigation: "secondary", label: "Gallery", lockedByDefault: false },
  { path: "/wall", navigation: "secondary", label: "Wall", lockedByDefault: true },
  { path: "/uber", label: "Rate your Uber", lockedByDefault: false },
  { path: "/invoice", label: "Invoices", lockedByDefault: false },
  { path: "/jumpscare", indexable: false, label: "Jumpscare", lockedByDefault: false },
  { path: "/rickroll", indexable: false, label: "Rickroll", lockedByDefault: false },
  {
    path: "/terminal",
    navigation: "more",
    indexable: false,
    label: "Terminal",
    lockedByDefault: false,
  },
  { path: "/statistics", navigation: "more", label: "Statistics", lockedByDefault: false },
];

export const publicRoutes = definitions.map((route) => ({
  enabled: true,
  listedByDefault: true,
  indexable: true,
  ...route,
}));
const byPath = new Map(publicRoutes.map((route) => [route.path, route]));

export function routeFor(path: string) {
  let current = path;
  while (current) {
    const route = byPath.get(current);
    if (route) return route;
    current = current.slice(0, current.lastIndexOf("/"));
  }
}

export function routeEnabled(path: string) {
  const route = routeFor(path);
  return !!route?.enabled && (!route.parent || !!byPath.get(route.parent)?.enabled);
}

export const routes = Object.fromEntries(
  publicRoutes.filter((route) => !route.parent).map((route) => [route.path, route.enabled]),
);
