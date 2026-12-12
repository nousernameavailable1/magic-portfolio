export const adminNavigation = [
  {
    label: "Overview",
    links: [{ href: "/admin/dashboard", label: "Dashboard", icon: "globe" }],
  },
  {
    label: "Content",
    links: [
      { href: "/admin/wall", label: "Wall moderation", icon: "mail" },
      { href: "/admin/uber", label: "Uber moderation", icon: "mail" },
      { href: "/admin/notes", label: "Notes", icon: "stickyNote" },
      { href: "/admin/messages", label: "Messages", icon: "messages" },
      { href: "/admin/text", label: "Site content", icon: "text" },
    ],
  },
  {
    label: "Tools & access",
    links: [
      { href: "/admin/fakemail", label: "Fakemail", icon: "email" },
      { href: "/admin/invoices", label: "Invoices", icon: "document" },
      { href: "/admin/map", label: "Site map", icon: "map" },
      { href: "/admin/vpn", label: "VPN", icon: "openvpn" },
      { href: "/admin/host", label: "Host", icon: "server" },
    ],
  },
];
export const adminRoutes: { path: string; label: string; parent?: string }[] = [
  { path: "/admin", label: "Admin" },
  { path: "/admin/login", label: "Login", parent: "/admin" },
  ...adminNavigation.flatMap((group) =>
    group.links.map((link) => ({ path: link.href, label: link.label, parent: "/admin" })),
  ),
  { path: "/admin/uber/invoices", label: "Uber invoice settings", parent: "/admin/uber" },
];
