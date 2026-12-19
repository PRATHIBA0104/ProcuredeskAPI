import type { IconName } from "@/components/icons";
import type { Role } from "@/types";

export interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  /** Only shown to people allowed to edit the public website. */
  siteEditor?: boolean;
  /** When set, only these roles see the link (the API enforces the same rule). */
  roles?: Role[];
}

// Only pages that exist and work are listed: no dead links.
export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/vendors", label: "Vendors", icon: "building" },
  { href: "/contracts", label: "Contracts", icon: "file" },
  { href: "/negotiations", label: "Negotiations", icon: "scale" },
  { href: "/procurement", label: "Procurement", icon: "cart" },
  { href: "/spend", label: "Spend analysis", icon: "chart" },
  { href: "/optimization", label: "Savings ideas", icon: "lightbulb" },
  { href: "/reports", label: "Reports", icon: "report" },
];

export const ACCOUNT_NAV: NavItem[] = [
  { href: "/notifications", label: "Notifications", icon: "bell" },
  { href: "/team", label: "Team", icon: "users", roles: ["admin"] },
  { href: "/website", label: "Website", icon: "report", siteEditor: true },
  { href: "/profile", label: "My profile", icon: "user" },
];

// Page titles for the top bar, matched by the start of the path.
export function titleForPath(pathname: string): string {
  const all = [...NAV_ITEMS, ...ACCOUNT_NAV];
  return all.find((n) => pathname === n.href || pathname.startsWith(`${n.href}/`))?.label ?? "";
}
