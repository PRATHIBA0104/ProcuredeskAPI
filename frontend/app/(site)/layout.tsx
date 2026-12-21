import type { ReactNode } from "react";
import { FeedbackWidget } from "@/components/FeedbackWidget";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";

// Shared frame for the public pages. The signed-in app has its own layout.
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#f6f8fa] text-[#0e1726]">
      <SiteHeader />
      <main>{children}</main>
      <SiteFooter />
      <FeedbackWidget />
    </div>
  );
}
