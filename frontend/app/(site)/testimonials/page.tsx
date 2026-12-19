import type { Metadata } from "next";
import { TestimonialsView } from "@/components/site/views";

export const metadata: Metadata = { title: "Testimonials" };
export const instant = false;

export default function Page() {
  return <TestimonialsView />;
}
