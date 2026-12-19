"use client";

import { useApi } from "@/hooks/useApi";
import type { HomeContent, PageEnvelope } from "@/lib/cms";
import { embedUrl, mediaSrc } from "@/lib/cms";
import { APP_NAME } from "@/lib/config";
import { display, Prose } from "./parts";

function useHome() {
  const { data } = useApi<PageEnvelope<HomeContent>>("/cms/public/pages/home");
  return data?.data;
}

/** Hero headline and subtitle. Shows the built-in wording until the website content has loaded. */
export function HomeHeroText() {
  const home = useHome();
  return (
    <>
      <h1 className={`${display} max-w-xl text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl`}>
        {home?.heroTitle || "Find out about a renewal before the notice window closes."}
      </h1>
      <p className="mt-6 max-w-lg text-lg leading-relaxed text-slate-600">
        {home?.heroSubtitle ||
          `${APP_NAME} keeps your vendors, contracts and signed documents in one place, and works out the last day you can give notice on every contract.`}
      </p>
    </>
  );
}

/** Banner image or video, highlights, numbers and vision, all edited from the admin panel. Hidden when empty. */
export function HomeHighlights() {
  const home = useHome();
  if (!home) return null;
  const video = home.videoUrl ? embedUrl(home.videoUrl) : null;
  const hasAny = home.heroImageUrl || home.videoUrl || home.usps?.length || home.stats?.length || home.vision;
  if (!hasAny) return null;
  return (
    <section className="border-t border-[#d5dce4] bg-white">
      <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
        {(home.heroImageUrl || home.videoUrl) && (
          <div className="mb-12 overflow-hidden rounded-xl border border-[#d5dce4] bg-[#f6f8fa]">
            {video ? (
              <iframe src={video} title="Introduction video" className="aspect-video w-full" allow="encrypted-media; picture-in-picture" allowFullScreen loading="lazy" />
            ) : home.videoUrl && !home.heroImageUrl ? (
              <a href={home.videoUrl} target="_blank" rel="noopener noreferrer" className="block p-8 text-teal-800 underline">
                Watch the introduction video
              </a>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={mediaSrc(home.heroImageUrl)} alt="" className="max-h-[28rem] w-full object-cover" />
            )}
          </div>
        )}
        {home.usps?.length > 0 && (
          <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {home.usps.map((u) => (
              <div key={u.title}>
                <h3 className="text-lg font-semibold">{u.title}</h3>
                <p className="mt-1.5 leading-relaxed text-slate-600">{u.text}</p>
              </div>
            ))}
          </div>
        )}
        {home.stats?.length > 0 && (
          <dl className="mt-12 grid gap-6 border-t border-[#d5dce4] pt-8 sm:grid-cols-3">
            {home.stats.map((s) => (
              <div key={s.label}>
                <dd className={`${display} text-3xl font-semibold`}>{s.value}</dd>
                <dt className="mt-1 text-sm text-slate-600">{s.label}</dt>
              </div>
            ))}
          </dl>
        )}
        {home.vision && (
          <div className="mt-12 max-w-2xl">
            <h2 className={`${display} text-2xl font-semibold`}>Our vision</h2>
            <div className="mt-3 text-slate-600">
              <Prose text={home.vision} />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
