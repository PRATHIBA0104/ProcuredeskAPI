import { API_URL } from "./config";

// Shapes of the website content returned by /cms/public/*.
export interface HomeContent {
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  videoUrl: string;
  vision: string;
  usps: { title: string; text: string }[];
  stats: { label: string; value: string }[];
}
export interface AboutContent {
  intro: string;
  mission: string;
  vision: string;
  story: string;
  milestones: { year: string; title: string; text: string }[];
  achievements: { title: string; text: string }[];
  team: { name: string; role: string; bio: string; photoUrl: string }[];
}
export interface ContactContent {
  email: string;
  phone: string;
  address: string;
  supportHours: string;
  supportNote: string;
}
export interface FooterContent {
  companyName: string;
  tagline: string;
  copyright: string;
  social: { linkedin: string; twitter: string; facebook: string; instagram: string; youtube: string };
}
export interface LegalContent {
  title: string;
  effectiveDate: string;
  body: string;
}
export interface PageEnvelope<T> {
  success: boolean;
  data: T;
}

export interface Service {
  _id: string;
  title: string;
  slug: string;
  summary: string;
  description: string;
  features: string[];
  priceLabel: string;
  priceNote: string;
  imageUrl: string;
  order: number;
  published: boolean;
}
export type PostCategory = "insight" | "industry" | "news" | "announcement";
export interface Post {
  _id: string;
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  coverUrl: string;
  category: PostCategory;
  author: string;
  publishedAt: string;
  published: boolean;
}
export type JobType = "full_time" | "part_time" | "internship" | "contract";
export interface Job {
  _id: string;
  title: string;
  department: string;
  location: string;
  type: JobType;
  description: string;
  requirements: string[];
  closingDate?: string | null;
  published: boolean;
}
export interface ClientItem {
  _id: string;
  name: string;
  kind: "client" | "partner";
  logoUrl: string;
  websiteUrl: string;
  description: string;
  order: number;
  published: boolean;
}
export interface Testimonial {
  _id: string;
  authorName: string;
  authorRole: string;
  company: string;
  quote: string;
  rating: number;
  photoUrl: string;
  order: number;
  published: boolean;
}
export interface Faq {
  _id: string;
  question: string;
  answer: string;
  category: string;
  order: number;
  published: boolean;
}
export interface Application {
  _id: string;
  jobId: string;
  jobTitle: string;
  name: string;
  email: string;
  phone: string;
  coverNote: string;
  resumeLink: string;
  resume?: { fileName: string; mime: string; size: number };
  status: "new" | "reviewing" | "shortlisted" | "rejected" | "hired";
  createdAt: string;
}
export interface Enquiry {
  _id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: "new" | "read" | "resolved";
  createdAt: string;
}
export interface ListResponse<T> {
  data: T[];
  pagination: { page: number; limit: number; total: number; pages: number };
}

export const JOB_TYPE_LABEL: Record<JobType, string> = { full_time: "Full time", part_time: "Part time", internship: "Internship", contract: "Contract" };
export const POST_CATEGORY_LABEL: Record<PostCategory, string> = { insight: "Insight", industry: "Industry update", news: "Company news", announcement: "Announcement" };

// Pictures uploaded in the admin panel are stored on the API server and referenced by a relative path.
const API_ORIGIN = API_URL.replace(/\/api\/v1$/, "");
export function mediaSrc(url: string | undefined | null): string {
  if (!url) return "";
  return url.startsWith("/") ? `${API_ORIGIN}${url}` : url;
}

/** Turn a pasted YouTube or Vimeo link into an embeddable URL. Anything else returns null (shown as a plain link instead). */
export function embedUrl(link: string): string | null {
  try {
    const u = new URL(link);
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtu.be") return `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}`;
    if (host === "youtube.com" && u.pathname === "/watch" && u.searchParams.get("v")) return `https://www.youtube-nocookie.com/embed/${u.searchParams.get("v")}`;
    if (host === "youtube.com" && u.pathname.startsWith("/embed/")) return `https://www.youtube-nocookie.com${u.pathname}`;
    if (host === "vimeo.com" && /^\/\d+$/.test(u.pathname)) return `https://player.vimeo.com/video${u.pathname}`;
  } catch {
    /* not a valid URL */
  }
  return null;
}
