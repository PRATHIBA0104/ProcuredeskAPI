"use client";

import Link from "next/link";
import { useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { useApi } from "@/hooks/useApi";
import { api, errorMessage } from "@/lib/api";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { useAuth } from "@/context/AuthContext";
import { WebsiteShell } from "./Shell";
import { COLLECTION_CONFIG, PAGE_CONFIG } from "./config";

interface Counts {
  services: number; posts: number; jobs: number; clients: number; testimonials: number; faqs: number; newEnquiries: number; newApplications: number; newFeedback: number;
}

export function OverviewView() {
  const { user } = useAuth();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<{ counts: Counts }>(user?.canEditSite ? "/cms/admin/overview" : null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const c = data?.counts;

  async function starter() {
    setBusy(true);
    setErr("");
    try {
      const r = await api.post<{ created: { services: number; faqs: number } }>("/cms/admin/starter");
      toast.success(r.created.services + r.created.faqs ? `Added ${r.created.services} services and ${r.created.faqs} FAQs` : "Nothing to add: you already have services and FAQs");
      reload();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <WebsiteShell title="Website" description="Edit the public website. Changes show on the site straight away.">
      {(error || err) && <Alert>{error || err}</Alert>}
      {loading && !c ? (
        <div className="flex justify-center py-12 text-teal-700"><Spinner className="h-6 w-6" /></div>
      ) : (
        c && (
          <div className="space-y-6">
            {(c.newApplications > 0 || c.newEnquiries > 0 || c.newFeedback > 0) && (
              <Alert kind="info">
                You have {c.newEnquiries} new {c.newEnquiries === 1 ? "enquiry" : "enquiries"} and {c.newApplications} new {c.newApplications === 1 ? "application" : "applications"}, and {c.newFeedback} new feedback.{" "}
                <Link href={c.newEnquiries ? "/website/enquiries" : c.newApplications ? "/website/applications" : "/website/feedback"} className="font-medium underline">Open the inbox</Link>
              </Alert>
            )}
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader title="Pages" description="Text, pictures and links on fixed pages." />
                <ul className="divide-y divide-slate-100">
                  {Object.entries(PAGE_CONFIG).map(([key, p]) => (
                    <li key={key} className="flex items-center justify-between px-5 py-3 text-sm">
                      <span>{p.label} <span className="text-slate-400">({p.where})</span></span>
                      <Link href={`/website/pages/${key}`} className="inline-block px-2 py-2 font-medium text-teal-800 hover:underline">Edit</Link>
                    </li>
                  ))}
                </ul>
              </Card>
              <Card>
                <CardHeader title="Lists" description="Items you add, change, hide or delete." />
                <ul className="divide-y divide-slate-100">
                  {Object.entries(COLLECTION_CONFIG).map(([key, p]) => (
                    <li key={key} className="flex items-center justify-between px-5 py-3 text-sm">
                      <span>{p.label} <span className="text-slate-400">({c[key as keyof Counts]})</span></span>
                      <Link href={`/website/content/${key}`} className="inline-block px-2 py-2 font-medium text-teal-800 hover:underline">Manage</Link>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
            <Card>
              <CardHeader title="Starter content" description="Adds a few plain services and FAQs to get you going. It only works while those lists are empty." />
              <div className="p-5">
                <Button variant="secondary" loading={busy} onClick={starter}>Load starter content</Button>
              </div>
            </Card>
          </div>
        )
      )}
    </WebsiteShell>
  );
}
