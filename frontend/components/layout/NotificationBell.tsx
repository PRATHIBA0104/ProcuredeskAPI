"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icons";
import { api } from "@/lib/api";

const POLL_MS = 60_000;

// A bell with the number of unread notifications. It checks again every minute and whenever the page changes.
export function NotificationBell() {
  const pathname = usePathname();
  const [count, setCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const check = () =>
      api
        .get<{ unreadCount: number }>("/notifications/unread-count")
        .then((r) => !cancelled && setCount(r.unreadCount))
        .catch(() => {
          /* the bell is a convenience: a failed check just keeps the last number */
        });
    check();
    const timer = window.setInterval(check, POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [pathname]);

  return (
    <Link
      href="/notifications"
      className="relative ml-auto rounded-lg p-2 text-slate-600 hover:bg-slate-100"
      aria-label={count > 0 ? `Notifications, ${count} unread` : "Notifications"}
    >
      <Icon name="bell" />
      {count > 0 && (
        <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white" aria-hidden="true">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
