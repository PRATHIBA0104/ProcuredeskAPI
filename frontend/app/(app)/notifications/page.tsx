import type { Metadata } from "next";
import { NotificationsView } from "./NotificationsView";

export const metadata: Metadata = { title: "Notifications" };
export const instant = false;

export default function Page() {
  return <NotificationsView />;
}
