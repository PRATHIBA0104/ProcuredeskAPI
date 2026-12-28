"use client";

import Link from "next/link";
import { useApi } from "@/hooks/useApi";
import type { ContactContent, FooterContent, PageEnvelope } from "@/lib/cms";
import { APP_NAME } from "@/lib/config";
import { SITE_LINKS } from "./SiteHeader";

const SOCIAL: [keyof FooterContent["social"], string][] = [
  ["linkedin", "LinkedIn"],
  ["twitter", "X (Twitter)"],
  ["facebook", "Facebook"],
  ["instagram", "Instagram"],
  ["youtube", "YouTube"],
];

// Company name, tagline and social links come from the admin panel. Until they load, sensible defaults show.
export function SiteFooter() {
  const footer = useApi<PageEnvelope<FooterContent>>("/cms/public/pages/footer").data?.data;
  const contact = useApi<PageEnvelope<ContactContent>>("/cms/public/pages/contact").data?.data;
  const links = footer ? SOCIAL.filter(([k]) => footer.social[k]) : [];

  return (
    <footer className="border-t border-[#d5dce4] bg-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <p className="text-base font-semibold text-[#0e1726]">{footer?.companyName ?? APP_NAME}</p>
          <p className="mt-2 max-w-xs text-sm leading-relaxed text-slate-600">{footer?.tagline ?? "Contract negotiation and procurement, in one place."}</p>
          {links.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {links.map(([k, label]) => (
                <li key={k}>
                  <a href={footer!.social[k]} target="_blank" rel="noopener noreferrer" className="text-teal-800 underline underline-offset-4 hover:text-teal-900">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <nav aria-label="Site pages">
          <p className="text-sm font-semibold text-[#0e1726]">Explore</p>
          <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm text-slate-600">
            {SITE_LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="inline-block py-1.5 hover:text-slate-900 hover:underline">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <p className="text-sm font-semibold text-[#0e1726]">Contact</p>
          <ul className="mt-3 space-y-2 text-sm text-slate-600">
            {contact?.email && (
              <li>
                <a href={`mailto:${contact.email}`} className="inline-block py-1.5 hover:text-slate-900 hover:underline">
                  {contact.email}
                </a>
              </li>
            )}
            {contact?.phone && <li>{contact.phone}</li>}
            {!contact?.email && !contact?.phone && (
              <li>
                <Link href="/contact" className="inline-block py-1.5 hover:text-slate-900 hover:underline">
                  Send us a message
                </Link>
              </li>
            )}
          </ul>
        </div>
      </div>
      <div className="border-t border-[#d5dce4]">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-5 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>
            © {new Date().getFullYear()} {footer?.copyright ?? `${APP_NAME}. All rights reserved.`}
          </p>
          <p className="flex gap-4">
            <Link href="/privacy" className="inline-block py-1.5 hover:text-slate-900 hover:underline">
              Privacy Policy
            </Link>
            <Link href="/terms" className="inline-block py-1.5 hover:text-slate-900 hover:underline">
              Terms of Service
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
