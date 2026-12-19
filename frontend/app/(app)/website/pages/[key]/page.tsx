import type { Metadata } from "next";
import { PageEditor } from "@/components/website/PageEditor";

export const metadata: Metadata = { title: "Edit page" };
export const instant = false;

export default async function Page({ params }: PageProps<"/website/pages/[key]">) {
  const { key } = await params;
  return <PageEditor key={key} pageKey={key} />;
}
