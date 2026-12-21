"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import { Alert } from "@/components/ui/Alert";
import { PageHeader } from "@/components/ui/Card";

const TABS: [string, string][] = [
  ["/website", "Overview"],
  ["/website/pages/home", "Pages"],
  ["/website/content/services", "Services"],
  ["/website/content/posts", "Blog"],
  ["/website/content/jobs", "Careers"],
  ["/website/applications", "Applications"],
  ["/website/content/clients", "Clients"],
  ["/website/content/testimonials", "Testimonials"],
  ["/website/content/faqs", "FAQs"],
  ["/website/enquiries", "Enquiries"],
  ["/website/media", "Pictures"],
  ["/website/feedback", "Feedback"],
  ["/website/analytics", "Reports"],
];

/** Wraps every Website screen: blocks people who may not edit the site, and shows the section tabs. */
export function WebsiteShell({ title, description, actions, children }: { title: string; description?: string; actions?: ReactNode; children: ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  if (!user?.canEditSite) {
    return (
      <>
        <PageHeader title="Website" />
        <Alert>
          You do not have permission to edit the website. Only an admin or manager whose email is on the site editors list can do this. Ask the person who runs the server to add your email to SITE_EDITOR_EMAILS.
        </Alert>
      </>
    );
  }
  return (
    <>
      <PageHeader title={title} description={description} actions={actions} />
      <nav aria-label="Website sections" className="-mt-2 mb-6 flex gap-1 overflow-x-auto border-b border-slate-200 pb-px">
        {TABS.map(([href, label]) => {
          const active = href === "/website" ? pathname === "/website" : href.startsWith("/website/pages") ? pathname.startsWith("/website/pages") : pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`shrink-0 border-b-2 px-3 py-2 text-sm font-medium ${active ? "border-teal-700 text-teal-800" : "border-transparent text-slate-600 hover:text-slate-900"}`}>
              {label}
            </Link>
          );
        })}
      </nav>
      {children}
    </>
  );
}
