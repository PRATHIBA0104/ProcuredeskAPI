"use client";

import { useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { useApi } from "@/hooks/useApi";
import { api, errorMessage } from "@/lib/api";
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

interface Row { _id: string; rating: number; comment: string; email: string; page: string; status: string; createdAt: string }

export function FeedbackView() {
  const { user } = useAuth();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi<{ data: Row[]; pagination: PageInfo; average: number | null; count: number; unread: number }>(user?.canEditSite ? "/cms/admin/feedback" : null, { page });
  const [del, setDel] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const [delErr, setDelErr] = useState("");

  async function setStatus(r: Row, status: string) {
    try {
      await api.patch(`/cms/admin/feedback/${r._id}`, { status });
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
      await api.delete(`/cms/admin/feedback/${del._id}`);
      toast.success("Deleted");
      setDel(null);
      reload();
    } catch (e) {
      setDelErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <WebsiteShell title="Customer feedback" description={data ? `${data.count} answers${data.average ? `, average rating ${data.average} out of 5` : ""}. Collected from the Feedback button.` : "Collected from the Feedback button."}>
      {error && <Alert>{error}</Alert>}
      <Card>
        {loading && !data ? (
          <div className="flex justify-center py-12 text-teal-700"><Spinner className="h-6 w-6" /></div>
        ) : data && data.data.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-slate-600">No feedback yet. Visitors and signed-in users can send it from the Feedback button at the bottom right of every page.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data?.data.map((r) => (
              <li key={r._id} className="space-y-2 px-5 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      <span aria-label={`${r.rating} out of 5`}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span>
                      {r.status === "new" && <span className="ml-2 rounded-full bg-teal-100 px-2 py-0.5 text-xs text-teal-800">New</span>}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatDate(r.createdAt)} · page {r.page || "unknown"}
                      {r.email && <> · <a href={`mailto:${r.email}`} className="underline">{r.email}</a></>}
                    </p>
                  </div>
                  <select aria-label="Status" value={r.status} onChange={(e) => setStatus(r, e.target.value)} className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm capitalize">
                    {["new", "read", "resolved"].map((s) => (<option key={s} value={s}>{s}</option>))}
                  </select>
                </div>
                {r.comment && <p className="whitespace-pre-line rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{r.comment}</p>}
                <Button size="sm" variant="ghost" onClick={() => { setDelErr(""); setDel(r); }}>Delete</Button>
              </li>
            ))}
          </ul>
        )}
        {data && data.pagination.pages > 1 && <Pagination info={data.pagination} onPage={setPage} noun="answers" />}
      </Card>
      <ConfirmDialog open={del !== null} title="Delete this feedback?" confirmLabel="Delete" danger busy={busy} error={delErr} onConfirm={remove} onCancel={() => setDel(null)}>
        <p className="text-sm text-slate-600">This feedback will be removed. This cannot be undone.</p>
      </ConfirmDialog>
    </WebsiteShell>
  );
}
