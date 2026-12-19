"use client";

import { useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { useApi } from "@/hooks/useApi";
import { api, downloadFile, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Pagination } from "@/components/ui/Pagination";
import { Spinner } from "@/components/ui/Spinner";
import { useAuth } from "@/context/AuthContext";
import type { Pagination as PageInfo } from "@/types";
import { WebsiteShell } from "./Shell";

const APP_STATUSES = ["new", "reviewing", "shortlisted", "rejected", "hired"];
const ENQ_STATUSES = ["new", "read", "resolved"];

interface Row {
  _id: string; name: string; email: string; phone?: string; status: string; createdAt: string;
  subject?: string; message?: string; jobTitle?: string; coverNote?: string; resumeLink?: string; resume?: { fileName?: string; size?: number };
}

function Inbox({ kind }: { kind: "applications" | "enquiries" }) {
  const { user } = useAuth();
  const toast = useToast();
  const isApp = kind === "applications";
  const statuses = isApp ? APP_STATUSES : ENQ_STATUSES;
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi<{ data: Row[]; pagination: PageInfo }>(user?.canEditSite ? `/cms/admin/${kind}` : null, { page });
  const [del, setDel] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const [delErr, setDelErr] = useState("");

  async function setStatus(r: Row, status: string) {
    try {
      await api.patch(`/cms/admin/${kind}/${r._id}`, { status });
      toast.success(`Marked ${status}`);
      reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }
  async function remove() {
    if (!del) return;
    setBusy(true);
    setDelErr("");
    try {
      await api.delete(`/cms/admin/${kind}/${del._id}`);
      toast.success("Deleted");
      setDel(null);
      reload();
    } catch (e) {
      setDelErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function resume(r: Row) {
    try {
      await downloadFile(`/cms/admin/applications/${r._id}/resume`, r.resume?.fileName ?? "resume");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  return (
    <WebsiteShell title={isApp ? "Job applications" : "Enquiries"} description={isApp ? "People who applied through the Careers page." : "Messages sent from the Contact page."}>
      {error && <Alert>{error}</Alert>}
      <Card>
        {loading && !data ? (
          <div className="flex justify-center py-12 text-teal-700"><Spinner className="h-6 w-6" /></div>
        ) : data && data.data.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-slate-600">{isApp ? "No applications yet." : "No enquiries yet."}</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data?.data.map((r) => (
              <li key={r._id} className="space-y-2 px-5 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{r.name} {r.status === "new" && <span className="ml-1 rounded-full bg-teal-100 px-2 py-0.5 text-xs text-teal-800">New</span>}</p>
                    <p className="text-xs text-slate-500">
                      <a href={`mailto:${r.email}`} className="underline">{r.email}</a>
                      {r.phone ? ` · ${r.phone}` : ""} · {formatDate(r.createdAt)}
                    </p>
                    <p className="mt-1 text-sm text-slate-700">{isApp ? `Applied for ${r.jobTitle}` : r.subject || "No subject"}</p>
                  </div>
                  <select aria-label={`Status for ${r.name}`} value={r.status} onChange={(e) => setStatus(r, e.target.value)} className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm capitalize">
                    {statuses.map((s) => (<option key={s} value={s}>{s}</option>))}
                  </select>
                </div>
                {(isApp ? r.coverNote : r.message) && <p className="whitespace-pre-line rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{isApp ? r.coverNote : r.message}</p>}
                <div className="flex flex-wrap gap-2">
                  {isApp && r.resume?.fileName && <Button size="sm" variant="secondary" onClick={() => resume(r)}>Download resume</Button>}
                  {isApp && r.resumeLink && (
                    <a href={r.resumeLink} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center rounded-lg border border-slate-300 px-3 text-sm text-slate-700 hover:bg-slate-50">Open resume link</a>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => { setDelErr(""); setDel(r); }}>Delete</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {data && data.pagination.pages > 1 && <Pagination info={data.pagination} onPage={setPage} noun={kind} />}
      </Card>
      <ConfirmDialog open={del !== null} title={isApp ? "Delete this application?" : "Delete this enquiry?"} confirmLabel="Delete" danger busy={busy} error={delErr} onConfirm={remove} onCancel={() => setDel(null)}>
        <p className="text-sm text-slate-600">{del?.name}&rsquo;s {isApp ? "application and resume" : "message"} will be removed. This cannot be undone.</p>
      </ConfirmDialog>
    </WebsiteShell>
  );
}

export const ApplicationsView = () => <Inbox kind="applications" />;
export const EnquiriesView = () => <Inbox kind="enquiries" />;
