import type { Metadata } from "next";
import { PostDetailView } from "@/components/site/views";

export const metadata: Metadata = { title: "Post" };
export const instant = false;

export default async function Page({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  return <PostDetailView slug={slug} />;
}
