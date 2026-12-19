import type { Metadata } from "next";
import { CollectionManager } from "@/components/website/CollectionManager";

export const metadata: Metadata = { title: "Website content" };
export const instant = false;

export default async function Page({ params }: PageProps<"/website/content/[collection]">) {
  const { collection } = await params;
  return <CollectionManager key={collection} collection={collection} />;
}
