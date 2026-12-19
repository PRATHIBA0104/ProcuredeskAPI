"use client";

import type { ReactNode } from "react";
import { Alert } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";
import { mediaSrc } from "@/lib/cms";

export const display = "font-[family-name:var(--font-display)]";

export function PageIntro({ title, intro }: { title: string; intro?: string }) {
  return (
    <section className="border-b border-[#d5dce4] bg-white">
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 lg:py-16">
        <h1 className={`${display} max-w-3xl text-4xl font-semibold leading-tight tracking-tight text-[#0e1726] sm:text-5xl`}>{title}</h1>
        {intro && <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-600">{intro}</p>}
      </div>
    </section>
  );
}

export function Section({ title, children, tone = "plain", id }: { title?: string; children: ReactNode; tone?: "plain" | "white"; id?: string }) {
  return (
    <section id={id} className={`border-b border-[#d5dce4] ${tone === "white" ? "bg-white" : ""}`}>
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 lg:py-14">
        {title && <h2 className={`${display} mb-8 text-2xl font-semibold tracking-tight text-[#0e1726] sm:text-3xl`}>{title}</h2>}
        {children}
      </div>
    </section>
  );
}

/** Loading, error and empty states in one place so every public page behaves the same. */
export function Loaded({ loading, error, empty, emptyText, children }: { loading: boolean; error?: string; empty?: boolean; emptyText?: string; children: ReactNode }) {
  if (error) return <Alert>{error}</Alert>;
  if (loading) {
    return (
      <div className="flex justify-center py-16 text-teal-700">
        <Spinner className="h-7 w-7" />
      </div>
    );
  }
  if (empty) return <p className="rounded-xl border border-dashed border-[#b9c3cf] bg-white px-6 py-12 text-center text-slate-500">{emptyText ?? "Nothing here yet. Please check back soon."}</p>;
  return <>{children}</>;
}

/** Text entered in the admin panel: blank lines make paragraphs. Shown as plain text, never as HTML. */
export function Prose({ text }: { text: string }) {
  const paras = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  return (
    <div className="space-y-4 text-base leading-relaxed text-slate-700">
      {paras.map((p, i) => (
        <p key={i} className="whitespace-pre-line">
          {p}
        </p>
      ))}
    </div>
  );
}

export function Img({ src, alt, className }: { src?: string; alt: string; className?: string }) {
  if (!src) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={mediaSrc(src)} alt={alt} loading="lazy" className={className} />;
}

export function Stars({ rating }: { rating: number }) {
  return (
    <span role="img" aria-label={`${rating} out of 5`} className="text-amber-500">
      {"★".repeat(rating)}
      <span className="text-slate-300">{"★".repeat(5 - rating)}</span>
    </span>
  );
}

export const btn = "inline-flex h-11 items-center justify-center rounded-lg bg-teal-700 px-5 text-sm font-medium text-white hover:bg-teal-800";
export const btnLight = "inline-flex h-11 items-center justify-center rounded-lg border border-[#b9c3cf] bg-white px-5 text-sm font-medium text-[#0e1726] hover:bg-slate-50";
