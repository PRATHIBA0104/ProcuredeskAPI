"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icons";
import { useAuth } from "@/context/AuthContext";
import { APP_NAME } from "@/lib/config";

export const SITE_LINKS = [
  { href: "/about", label: "About us" },
  { href: "/services", label: "Services" },
  { href: "/clients", label: "Clients" },
  { href: "/testimonials", label: "Testimonials" },
  { href: "/blog", label: "Blog" },
  { href: "/careers", label: "Careers" },
  { href: "/faqs", label: "FAQs" },
  { href: "/contact", label: "Contact" },
];

const linkClass = (active: boolean) =>
  `rounded-md px-2.5 py-1.5 text-sm ${active ? "font-medium text-teal-800" : "text-slate-600 hover:text-slate-900"}`;

// One header for the home page and every public page, so the whole site is connected.
export function SiteHeader() {
  const { status } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-30 border-b border-[#d5dce4] bg-[#f6f8fa]/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5" aria-label={`${APP_NAME} home`}>
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-teal-700 text-sm font-bold text-white">P</span>
          <span className="text-base font-semibold tracking-tight text-[#0e1726]">{APP_NAME}</span>
        </Link>

        <nav aria-label="Main" className="hidden items-center lg:flex">
          {SITE_LINKS.map((l) => (
            <Link key={l.href} href={l.href} aria-current={isActive(l.href) ? "page" : undefined} className={linkClass(isActive(l.href))}>
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {status === "authed" ? (
            <Link href="/dashboard" className="inline-flex h-10 items-center whitespace-nowrap rounded-lg bg-teal-700 px-3 text-sm font-medium text-white hover:bg-teal-800 sm:px-4">
              Open dashboard
            </Link>
          ) : (
            <>
              <Link href="/login" className="hidden h-10 items-center whitespace-nowrap rounded-lg px-3 text-sm font-medium text-slate-700 hover:text-slate-900 sm:inline-flex">
                Sign in
              </Link>
              <Link href="/register" className="inline-flex h-10 items-center whitespace-nowrap rounded-lg bg-teal-700 px-3 text-sm font-medium text-white hover:bg-teal-800 sm:px-4">
                Create account
              </Link>
            </>
          )}
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-200/60 lg:hidden"
          >
            <Icon name={open ? "x" : "menu"} />
          </button>
        </div>
      </div>

      {open && (
        <nav id="site-menu" aria-label="Mobile" className="border-t border-[#d5dce4] bg-white px-5 py-3 lg:hidden">
          <ul className="grid grid-cols-2 gap-1">
            {SITE_LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} onClick={() => setOpen(false)} className="block rounded-md px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-100">
                  {l.label}
                </Link>
              </li>
            ))}
            {status !== "authed" && (
              <li>
                <Link href="/login" onClick={() => setOpen(false)} className="block rounded-md px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-100">
                  Sign in
                </Link>
              </li>
            )}
          </ul>
        </nav>
      )}
    </header>
  );
}
