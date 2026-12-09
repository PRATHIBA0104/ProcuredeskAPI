"use client";

import { useState } from "react";
import Link from "next/link";
import { useApi } from "@/hooks/useApi";
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { AppNotification } from "@/types";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, PageHeader } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/icons";

const TONE = { info: "slate", warning: "amber", critical: "red" } as const;
const LABEL = { info: "Info", warning: "Needs attention", critical: "Urgent" } as const;

export function NotificationsView() {
  const { data, error, loading, reload } = useApi<{ items: AppNotification[]; unreadCount: number }>("/notifications");
  const [actionErr, setActionErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function act(fn: () => Promise<unknown>) {
    setBusy(true);
    setActionErr("");
    try {
      await fn();
      reload();
    } catch (err) {
      setActionErr(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Notice deadlines, expiring contracts and approvals that need you. They are checked when you open the app, not sent by email."
        actions={
          data && data.unreadCount > 0 && (
            <Button variant="secondary" loading={busy} onClick={() => act(() => api.post("/notifications/read-all"))}>
              Mark all as read
            </Button>
          )
        }
      />
      {(error || actionErr) && <Alert>{error || actionErr}</Alert>}
      <Card>
        {!data ? (
          loading && (
            <div className="flex justify-center py-16 text-teal-700">
              <Spinner className="h-7 w-7" />
            </div>
          )
        ) : data.items.length === 0 ? (
          <EmptyState icon={<Icon name="bell" />} title="You're all caught up" description="Alerts appear here when a notice deadline or contract end date gets close, or an approval is waiting." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.items.map((n) => (
              <li key={n._id} className={`flex items-start gap-4 px-5 py-4 ${n.read ? "" : "bg-teal-50/40"}`}>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className={`text-sm ${n.read ? "text-slate-700" : "font-semibold text-slate-900"}`}>{n.title}</p>
                    <Badge tone={TONE[n.severity]}>{LABEL[n.severity]}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{n.message}</p>
                  <p className="mt-1 text-xs text-slate-500">{formatDate(n.createdAt)}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  {n.link && (
                    <Link href={n.link} onClick={() => !n.read && void api.post(`/notifications/${n._id}/read`).catch(() => {})} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                      View
                    </Link>
                  )}
                  {!n.read && (
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => act(() => api.post(`/notifications/${n._id}/read`))}>
                      Mark as read
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
