"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { trackEvent } from "@/lib/track";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { SelectField, TextAreaField, TextField } from "@/components/ui/Field";
import { Pagination } from "@/components/ui/Pagination";
import { useApi } from "@/hooks/useApi";
import { ApiError, api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import {
  JOB_TYPE_LABEL, POST_CATEGORY_LABEL, embedUrl, mediaSrc,
} from "@/lib/cms";
import type {
  AboutContent, ClientItem, ContactContent, Faq, Job, LegalContent, ListResponse, PageEnvelope, Post, Service, Testimonial,
} from "@/lib/cms";
import { Img, Loaded, PageIntro, Prose, Section, Stars, btn, btnLight, display } from "./parts";

const card = "rounded-xl border border-[#d5dce4] bg-white";

/* ---------------- About us ---------------- */
export function AboutView() {
  const { data, error, loading } = useApi<PageEnvelope<AboutContent>>("/cms/public/pages/about");
  const a = data?.data;
  return (
    <>
      <PageIntro title="About us" intro={a?.intro} />
      <Loaded loading={loading} error={error}>
        {a && (
          <>
            <Section>
              <div className="grid gap-8 md:grid-cols-2">
                <div className={`${card} p-6`}>
                  <h2 className={`${display} text-xl font-semibold`}>Our mission</h2>
                  <p className="mt-3 leading-relaxed text-slate-700">{a.mission}</p>
                </div>
                <div className={`${card} p-6`}>
                  <h2 className={`${display} text-xl font-semibold`}>Our vision</h2>
                  <p className="mt-3 leading-relaxed text-slate-700">{a.vision}</p>
                </div>
              </div>
            </Section>
            {a.story && (
              <Section title="Our story" tone="white">
                <div className="max-w-2xl">
                  <Prose text={a.story} />
                </div>
              </Section>
            )}
            {a.milestones.length > 0 && (
              <Section title="Our journey">
                <ol className="max-w-2xl">
                  {a.milestones.map((m, i) => (
                    <li key={i} className="relative grid grid-cols-[4.5rem_1fr] gap-x-5">
                      <p className="pt-0.5 text-right text-sm font-medium tabular-nums text-teal-800">{m.year}</p>
                      <div className={`relative border-l-2 border-[#d5dce4] pl-6 ${i === a.milestones.length - 1 ? "" : "pb-8"}`}>
                        <span className="absolute -left-[7px] top-1.5 h-3 w-3 rounded-full bg-teal-700 ring-4 ring-[#f6f8fa]" aria-hidden="true" />
                        <h3 className="font-semibold">{m.title}</h3>
                        {m.text && <p className="mt-1 text-slate-600">{m.text}</p>}
                      </div>
                    </li>
                  ))}
                </ol>
              </Section>
            )}
            {a.achievements.length > 0 && (
              <Section title="Achievements" tone="white">
                <ul className="grid gap-4 sm:grid-cols-2">
                  {a.achievements.map((x, i) => (
                    <li key={i} className={`${card} p-5`}>
                      <h3 className="font-semibold">{x.title}</h3>
                      {x.text && <p className="mt-1 text-sm text-slate-600">{x.text}</p>}
                    </li>
                  ))}
                </ul>
              </Section>
            )}
            {a.team.length > 0 && (
              <Section title="Our team">
                <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {a.team.map((t, i) => (
                    <li key={i} className={`${card} p-5`}>
                      {t.photoUrl ? (
                        <Img src={t.photoUrl} alt={`Photo of ${t.name}`} className="mb-4 h-20 w-20 rounded-full object-cover" />
                      ) : (
                        <span className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-teal-50 text-xl font-semibold text-teal-800" aria-hidden="true">
                          {t.name.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("")}
                        </span>
                      )}
                      <h3 className="font-semibold">{t.name}</h3>
                      {t.role && <p className="text-sm text-teal-800">{t.role}</p>}
                      {t.bio && <p className="mt-2 text-sm text-slate-600">{t.bio}</p>}
                    </li>
                  ))}
                </ul>
              </Section>
            )}
          </>
        )}
      </Loaded>
    </>
  );
}

/* ---------------- Services ---------------- */
export function ServicesView() {
  const { data, error, loading } = useApi<ListResponse<Service>>("/cms/public/services", { limit: 50 });
  return (
    <>
      <PageIntro title="Services and solutions" intro="What ProcureDesk does for your vendor, contract and purchasing work." />
      <Section>
        <Loaded loading={loading} error={error} empty={data?.data.length === 0} emptyText="Our services will be listed here soon.">
          <ul className="grid gap-6 md:grid-cols-2">
            {data?.data.map((s) => (
              <li key={s._id} className={`${card} flex flex-col overflow-hidden`}>
                <Img src={s.imageUrl} alt="" className="h-44 w-full object-cover" />
                <div className="flex flex-1 flex-col p-6">
                  <h2 className={`${display} text-xl font-semibold`}>{s.title}</h2>
                  <p className="mt-2 text-slate-600">{s.summary}</p>
                  {s.features.length > 0 && (
                    <ul className="mt-4 space-y-1.5 text-sm text-slate-700">
                      {s.features.slice(0, 4).map((f) => (
                        <li key={f} className="flex gap-2.5">
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-700" aria-hidden="true" />
                          {f}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-auto flex items-center justify-between pt-5">
                    <span className="text-sm font-medium text-slate-800">{s.priceLabel}</span>
                    <Link href={`/services/${s.slug}`} className="text-sm font-medium text-teal-800 underline underline-offset-4 hover:text-teal-900">
                      Read more<span className="sr-only"> about {s.title}</span>
                    </Link>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Loaded>
      </Section>
    </>
  );
}

export function ServiceDetailView({ slug }: { slug: string }) {
  const { data, error, loading } = useApi<{ item: Service }>(`/cms/public/services/${slug}`);
  const s = data?.item;
  return (
    <>
      <PageIntro title={s?.title ?? "Service"} intro={s?.summary} />
      <Section>
        <Loaded loading={loading} error={error}>
          {s && (
            <div className="grid gap-10 lg:grid-cols-[1.6fr_1fr]">
              <div className="min-w-0 space-y-6">
                <Img src={s.imageUrl} alt="" className="max-h-80 w-full rounded-xl object-cover" />
                <Prose text={s.description} />
              </div>
              <aside className={`${card} self-start p-6`}>
                {s.priceLabel && <p className={`${display} text-2xl font-semibold`}>{s.priceLabel}</p>}
                {s.priceNote && <p className="mt-1 text-sm text-slate-500">{s.priceNote}</p>}
                {s.features.length > 0 && (
                  <ul className="mt-4 space-y-2 text-sm text-slate-700">
                    {s.features.map((f) => (
                      <li key={f} className="flex gap-2.5">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-700" aria-hidden="true" />
                        {f}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-6 flex flex-col gap-2">
                  <Link href="/contact" className={btn}>Ask about this service</Link>
                  <Link href="/services" className={btnLight}>All services</Link>
                </div>
              </aside>
            </div>
          )}
        </Loaded>
      </Section>
    </>
  );
}

/* ---------------- Blog ---------------- */
export function BlogView() {
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState("");
  const { data, error, loading } = useApi<ListResponse<Post>>("/cms/public/posts", { page, limit: 9, category });
  return (
    <>
      <PageIntro title="Blog and insights" intro="Articles on managing vendors, contracts and negotiations, plus company news." />
      <Section>
        <div className="mb-6 max-w-xs">
          <SelectField label="Topic" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
            <option value="">All topics</option>
            {Object.entries(POST_CATEGORY_LABEL).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </SelectField>
        </div>
        <Loaded loading={loading && !data} error={error} empty={data?.data.length === 0} emptyText="No articles yet. Check back soon.">
          <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {data?.data.map((p) => (
              <li key={p._id} className={`${card} flex flex-col overflow-hidden`}>
                <Img src={p.coverUrl} alt="" className="h-40 w-full object-cover" />
                <div className="flex flex-1 flex-col p-5">
                  <p className="text-xs font-medium text-teal-800">{POST_CATEGORY_LABEL[p.category]} · {formatDate(p.publishedAt)}</p>
                  <h2 className={`${display} mt-2 text-lg font-semibold leading-snug`}>
                    <Link href={`/blog/${p.slug}`} className="hover:underline">{p.title}</Link>
                  </h2>
                  <p className="mt-2 text-sm text-slate-600">{p.excerpt}</p>
                  {p.author && <p className="mt-auto pt-4 text-xs text-slate-500">By {p.author}</p>}
                </div>
              </li>
            ))}
          </ul>
          {data && <div className="mt-8"><Pagination info={data.pagination} onPage={setPage} noun="articles" /></div>}
        </Loaded>
      </Section>
    </>
  );
}

export function PostDetailView({ slug }: { slug: string }) {
  const { data, error, loading } = useApi<{ item: Post }>(`/cms/public/posts/${slug}`);
  const p = data?.item;
  return (
    <>
      <PageIntro title={p?.title ?? "Article"} intro={p ? `${POST_CATEGORY_LABEL[p.category]} · ${formatDate(p.publishedAt)}${p.author ? ` · By ${p.author}` : ""}` : undefined} />
      <Section>
        <Loaded loading={loading} error={error}>
          {p && (
            <article className="max-w-2xl space-y-6">
              <Img src={p.coverUrl} alt="" className="max-h-96 w-full rounded-xl object-cover" />
              <Prose text={p.body} />
              <Link href="/blog" className="inline-block text-sm font-medium text-teal-800 underline underline-offset-4">Back to all articles</Link>
            </article>
          )}
        </Loaded>
      </Section>
    </>
  );
}

/* ---------------- Careers ---------------- */
export function CareersView() {
  const { data, error, loading } = useApi<ListResponse<Job>>("/cms/public/jobs", { limit: 50 });
  return (
    <>
      <PageIntro title="Careers" intro="Join us. Internships and full-time roles, with an application form for every opening." />
      <Section>
        <Loaded loading={loading} error={error} empty={data?.data.length === 0} emptyText="There are no open positions right now. Write to us from the Contact page and we will keep your details in mind.">
          <ul className="space-y-4">
            {data?.data.map((j) => (
              <li key={j._id} className={`${card} flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between`}>
                <div>
                  <h2 className="text-lg font-semibold">{j.title}</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {[j.department, j.location, JOB_TYPE_LABEL[j.type]].filter(Boolean).join(" · ")}
                    {j.closingDate ? ` · Apply by ${formatDate(j.closingDate)}` : ""}
                  </p>
                </div>
                <Link href={`/careers/${j._id}`} className={btn}>View and apply<span className="sr-only"> for {j.title}</span></Link>
              </li>
            ))}
          </ul>
        </Loaded>
      </Section>
    </>
  );
}

export function JobDetailView({ id }: { id: string }) {
  const { data, error, loading } = useApi<{ item: Job }>(`/cms/public/jobs/${id}`);
  const j = data?.item;
  return (
    <>
      <PageIntro title={j?.title ?? "Job opening"} intro={j ? [j.department, j.location, JOB_TYPE_LABEL[j.type]].filter(Boolean).join(" · ") : undefined} />
      <Section>
        <Loaded loading={loading} error={error}>
          {j && (
            <div className="grid gap-10 lg:grid-cols-[1.2fr_1fr]">
              <div className="min-w-0 space-y-6">
                <Prose text={j.description} />
                {j.requirements.length > 0 && (
                  <div>
                    <h2 className={`${display} text-xl font-semibold`}>Requirements</h2>
                    <ul className="mt-3 space-y-2 text-slate-700">
                      {j.requirements.map((r) => (
                        <li key={r} className="flex gap-2.5">
                          <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-700" aria-hidden="true" />
                          {r}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {j.closingDate && <p className="text-sm text-slate-500">Applications close on {formatDate(j.closingDate)}.</p>}
              </div>
              <ApplyForm jobId={j._id} />
            </div>
          )}
        </Loaded>
      </Section>
    </>
  );
}

const MAX_RESUME = 5 * 1024 * 1024;

function ApplyForm({ jobId }: { jobId: string }) {
  const [form, setForm] = useState({ name: "", email: "", phone: "", coverNote: "", resumeLink: "", website: "" });
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string | undefined> = {
      name: form.name.trim().length < 2 ? "Enter your full name" : undefined,
      email: /^\S+@\S+\.\S+$/.test(form.email.trim()) ? undefined : "Enter a valid email address",
      resumeLink: !file && !form.resumeLink.trim() ? "Attach your resume or paste a link to it" : form.resumeLink && !/^https?:\/\//i.test(form.resumeLink.trim()) ? "The link must start with http:// or https://" : undefined,
      file: file && !/\.(pdf|docx?)$/i.test(file.name) ? "The resume must be a PDF, DOC or DOCX file" : file && file.size > MAX_RESUME ? "The resume must be 5 MB or smaller" : undefined,
    };
    setErrors(next);
    setFormError("");
    if (Object.values(next).some(Boolean)) return;
    const body = new FormData();
    for (const [k, v] of Object.entries(form)) if (v.trim()) body.append(k, v.trim());
    if (file) body.append("file", file);
    setBusy(true);
    try {
      await api.upload(`/cms/public/jobs/${jobId}/apply`, body);
      trackEvent("application");
      setDone(true);
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) setErrors(err.fieldErrors);
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (done) return <Alert kind="success">Application received. Thank you for applying. We will contact you by email if your profile fits.</Alert>;

  return (
    <form onSubmit={submit} noValidate className={`${card} space-y-4 self-start p-6`}>
      <h2 className={`${display} text-xl font-semibold`}>Apply for this role</h2>
      {formError && <Alert>{formError}</Alert>}
      <TextField label="Full name" required value={form.name} onChange={set("name")} error={errors.name} autoComplete="name" />
      <TextField label="Email" type="email" required value={form.email} onChange={set("email")} error={errors.email} autoComplete="email" />
      <TextField label="Phone (optional)" type="tel" value={form.phone} onChange={set("phone")} error={errors.phone} autoComplete="tel" />
      <div>
        <label htmlFor="resume-file" className="mb-1.5 block text-sm font-medium text-slate-700">Resume (PDF, DOC or DOCX, up to 5 MB)</label>
        <input id="resume-file" type="file" accept=".pdf,.doc,.docx" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium" />
        {errors.file && <p className="mt-1.5 text-sm text-red-600">{errors.file}</p>}
      </div>
      <TextField label="Or a link to your resume" value={form.resumeLink} onChange={set("resumeLink")} error={errors.resumeLink} placeholder="https://" inputMode="url" />
      <TextAreaField label="Why do you want to join us? (optional)" value={form.coverNote} onChange={set("coverNote")} error={errors.coverNote} />
      {/* Honeypot: hidden from people and screen readers; bots fill it in and are ignored. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} /></label>
      </div>
      <Button type="submit" loading={busy} className="w-full">Submit application</Button>
    </form>
  );
}

/* ---------------- Contact ---------------- */
export function ContactView() {
  const { data } = useApi<PageEnvelope<ContactContent>>("/cms/public/pages/contact");
  const c = data?.data;
  const [form, setForm] = useState({ name: "", email: "", phone: "", subject: "", message: "", website: "" });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string | undefined> = {
      name: form.name.trim().length < 2 ? "Enter your name" : undefined,
      email: /^\S+@\S+\.\S+$/.test(form.email.trim()) ? undefined : "Enter a valid email address",
      message: form.message.trim().length < 10 ? "Write at least 10 characters" : undefined,
    };
    setErrors(next);
    setFormError("");
    if (Object.values(next).some(Boolean)) return;
    setBusy(true);
    try {
      await api.post("/cms/public/enquiries", { ...form, name: form.name.trim(), email: form.email.trim(), message: form.message.trim() });
      trackEvent("enquiry");
      setDone(true);
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) setErrors(err.fieldErrors);
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageIntro title="Contact us" intro={c?.supportNote} />
      <Section>
        <div className="grid gap-10 lg:grid-cols-[1fr_1.3fr]">
          <div className={`${card} self-start p-6`}>
            <h2 className={`${display} text-xl font-semibold`}>Get in touch</h2>
            <dl className="mt-4 space-y-4 text-sm">
              {c?.email && (<div><dt className="text-slate-500">Email</dt><dd><a href={`mailto:${c.email}`} className="font-medium text-teal-800 underline underline-offset-4">{c.email}</a></dd></div>)}
              {c?.phone && (<div><dt className="text-slate-500">Phone</dt><dd className="font-medium">{c.phone}</dd></div>)}
              {c?.address && (<div><dt className="text-slate-500">Business address</dt><dd className="whitespace-pre-line font-medium">{c.address}</dd></div>)}
              {c?.supportHours && (<div><dt className="text-slate-500">Customer support hours</dt><dd className="font-medium">{c.supportHours}</dd></div>)}
              {c && !c.email && !c.phone && !c.address && <p className="text-slate-500">Use the form and we will reply by email.</p>}
            </dl>
          </div>

          {done ? (
            <Alert kind="success">Thank you. Your message has been sent and we will reply by email soon.</Alert>
          ) : (
            <form onSubmit={submit} noValidate className={`${card} space-y-4 p-6`}>
              <h2 className={`${display} text-xl font-semibold`}>Send an enquiry</h2>
              {formError && <Alert>{formError}</Alert>}
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label="Name" required value={form.name} onChange={set("name")} error={errors.name} autoComplete="name" />
                <TextField label="Email" type="email" required value={form.email} onChange={set("email")} error={errors.email} autoComplete="email" />
                <TextField label="Phone (optional)" type="tel" value={form.phone} onChange={set("phone")} error={errors.phone} autoComplete="tel" />
                <TextField label="Subject (optional)" value={form.subject} onChange={set("subject")} error={errors.subject} />
              </div>
              <TextAreaField label="Message" required value={form.message} onChange={set("message")} error={errors.message} />
              <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                <label>Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} /></label>
              </div>
              <Button type="submit" loading={busy}>Send message</Button>
            </form>
          )}
        </div>
      </Section>
    </>
  );
}

/* ---------------- Clients and partners ---------------- */
export function ClientsView() {
  const { data, error, loading } = useApi<ListResponse<ClientItem>>("/cms/public/clients", { limit: 50 });
  const groups: [string, ClientItem[]][] = [
    ["Our clients", data?.data.filter((c) => c.kind === "client") ?? []],
    ["Partners and alliances", data?.data.filter((c) => c.kind === "partner") ?? []],
  ];
  return (
    <>
      <PageIntro title="Our clients and partners" intro="The organizations we work with and the partners we collaborate with." />
      <Loaded loading={loading} error={error} empty={data?.data.length === 0} emptyText="Our clients and partners will be shown here soon.">
        {groups.filter(([, items]) => items.length > 0).map(([title, items]) => (
          <Section key={title} title={title}>
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((c) => {
                const body = (
                  <>
                    {c.logoUrl ? <Img src={c.logoUrl} alt={`${c.name} logo`} className="mb-4 h-14 w-auto max-w-[10rem] object-contain" /> : null}
                    <h3 className="font-semibold">{c.name}</h3>
                    {c.description && <p className="mt-1 text-sm text-slate-600">{c.description}</p>}
                  </>
                );
                return (
                  <li key={c._id} className={`${card} p-5`}>
                    {c.websiteUrl ? (
                      <a href={c.websiteUrl} target="_blank" rel="noopener noreferrer" className="block hover:opacity-80">
                        {body}
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    ) : body}
                  </li>
                );
              })}
            </ul>
          </Section>
        ))}
      </Loaded>
    </>
  );
}

/* ---------------- Testimonials ---------------- */
export function TestimonialsView() {
  const { data, error, loading } = useApi<ListResponse<Testimonial>>("/cms/public/testimonials", { limit: 50 });
  const items = data?.data ?? [];
  const avg = items.length ? Math.round((items.reduce((s, t) => s + t.rating, 0) / items.length) * 10) / 10 : 0;
  return (
    <>
      <PageIntro title="Testimonials" intro={items.length ? `${items.length} ${items.length === 1 ? "review" : "reviews"}, average rating ${avg} out of 5.` : "What our customers say."} />
      <Section>
        <Loaded loading={loading} error={error} empty={items.length === 0} emptyText="Customer reviews will appear here soon.">
          <ul className="grid gap-5 md:grid-cols-2">
            {items.map((t) => (
              <li key={t._id} className={`${card} p-6`}>
                <Stars rating={t.rating} />
                <blockquote className="mt-3 leading-relaxed text-slate-700">“{t.quote}”</blockquote>
                <div className="mt-4 flex items-center gap-3">
                  {t.photoUrl && <Img src={t.photoUrl} alt="" className="h-10 w-10 rounded-full object-cover" />}
                  <p className="text-sm">
                    <span className="font-semibold">{t.authorName}</span>
                    {(t.authorRole || t.company) && <span className="text-slate-500"> · {[t.authorRole, t.company].filter(Boolean).join(", ")}</span>}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Loaded>
      </Section>
    </>
  );
}

/* ---------------- FAQs ---------------- */
export function FaqsView() {
  const { data, error, loading } = useApi<ListResponse<Faq>>("/cms/public/faqs", { limit: 50 });
  const items = data?.data ?? [];
  const categories = [...new Set(items.map((f) => f.category || "General"))];
  return (
    <>
      <PageIntro title="Frequently asked questions" intro="Quick answers about what ProcureDesk does and how it works." />
      <Section>
        <Loaded loading={loading} error={error} empty={items.length === 0} emptyText="Questions and answers will appear here soon.">
          <div className="max-w-3xl space-y-10">
            {categories.map((cat) => (
              <div key={cat}>
                <h2 className={`${display} mb-3 text-xl font-semibold`}>{cat}</h2>
                <div className="divide-y divide-[#d5dce4] rounded-xl border border-[#d5dce4] bg-white">
                  {items.filter((f) => (f.category || "General") === cat).map((f) => (
                    <details key={f._id} className="group px-5 py-4">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                        {f.question}
                        <span aria-hidden="true" className="text-xl text-slate-400 group-open:rotate-45">+</span>
                      </summary>
                      <p className="mt-3 whitespace-pre-line leading-relaxed text-slate-600">{f.answer}</p>
                    </details>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <p className="mt-10 text-slate-600">Still have a question? <Link href="/contact" className="font-medium text-teal-800 underline underline-offset-4">Contact us</Link>.</p>
        </Loaded>
      </Section>
    </>
  );
}

/* ---------------- Privacy and Terms ---------------- */
export function LegalView({ pageKey }: { pageKey: "privacy" | "terms" }) {
  const { data, error, loading } = useApi<PageEnvelope<LegalContent>>(`/cms/public/pages/${pageKey}`);
  const p = data?.data;
  return (
    <>
      <PageIntro title={p?.title ?? (pageKey === "privacy" ? "Privacy Policy" : "Terms of Service")} intro={p?.effectiveDate ? `Effective ${p.effectiveDate}` : undefined} />
      <Section>
        <Loaded loading={loading} error={error}>
          {p && <div className="max-w-2xl"><Prose text={p.body} /></div>}
        </Loaded>
      </Section>
    </>
  );
}

// Used by the home page.
export { embedUrl, mediaSrc };
