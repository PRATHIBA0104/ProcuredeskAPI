import type { FieldSpec } from "./FormKit";

const pub: FieldSpec = { kind: "checkbox", name: "published", label: "Show on the website", hint: "Untick to keep it hidden while you work on it." };
const order: FieldSpec = { kind: "number", name: "order", label: "Position", hint: "Lower numbers appear first." };

export const PAGE_CONFIG: Record<string, { label: string; where: string; fields: FieldSpec[] }> = {
  home: {
    label: "Home page",
    where: "/",
    fields: [
      { kind: "text", name: "heroTitle", label: "Main headline", required: true },
      { kind: "textarea", name: "heroSubtitle", label: "Sub-headline", rows: 3 },
      { kind: "image", name: "heroImageUrl", label: "Banner picture" },
      { kind: "url", name: "videoUrl", label: "Video link", hint: "A YouTube or Vimeo link. If set, the video is shown instead of the banner picture." },
      { kind: "textarea", name: "vision", label: "Vision statement", rows: 3 },
      { kind: "objects", name: "usps", label: "Highlights", itemLabel: "Highlight", fields: [{ kind: "text", name: "title", label: "Title" }, { kind: "textarea", name: "text", label: "Text", rows: 2 }] },
      { kind: "objects", name: "stats", label: "Numbers", itemLabel: "Number", hint: "Only add numbers that are true and that you can back up.", fields: [{ kind: "text", name: "value", label: "Value" }, { kind: "text", name: "label", label: "What it counts" }] },
    ],
  },
  about: {
    label: "About us",
    where: "/about",
    fields: [
      { kind: "textarea", name: "intro", label: "Introduction", rows: 3 },
      { kind: "textarea", name: "mission", label: "Mission", rows: 3 },
      { kind: "textarea", name: "vision", label: "Vision", rows: 3 },
      { kind: "textarea", name: "story", label: "Our story", rows: 6, hint: "A blank line starts a new paragraph." },
      { kind: "objects", name: "milestones", label: "Milestones", itemLabel: "Milestone", fields: [{ kind: "text", name: "year", label: "Year" }, { kind: "text", name: "title", label: "Title" }, { kind: "textarea", name: "text", label: "Text", rows: 2 }] },
      { kind: "objects", name: "achievements", label: "Achievements", itemLabel: "Achievement", fields: [{ kind: "text", name: "title", label: "Title" }, { kind: "textarea", name: "text", label: "Text", rows: 2 }] },
      { kind: "objects", name: "team", label: "Team members", itemLabel: "Person", fields: [{ kind: "text", name: "name", label: "Name" }, { kind: "text", name: "role", label: "Role" }, { kind: "textarea", name: "bio", label: "Short bio", rows: 2 }, { kind: "image", name: "photoUrl", label: "Photo" }] },
    ],
  },
  contact: {
    label: "Contact details",
    where: "/contact",
    fields: [
      { kind: "text", name: "email", label: "Email address" },
      { kind: "text", name: "phone", label: "Phone number" },
      { kind: "textarea", name: "address", label: "Address", rows: 3 },
      { kind: "text", name: "supportHours", label: "Support hours" },
      { kind: "textarea", name: "supportNote", label: "Note under the form", rows: 2 },
    ],
  },
  footer: {
    label: "Footer and social links",
    where: "every page",
    fields: [
      { kind: "text", name: "companyName", label: "Company name", required: true },
      { kind: "text", name: "tagline", label: "Tagline" },
      { kind: "text", name: "copyright", label: "Copyright line" },
      {
        kind: "group",
        name: "social",
        label: "Social media links",
        fields: [
          { kind: "url", name: "linkedin", label: "LinkedIn" },
          { kind: "url", name: "twitter", label: "X (Twitter)" },
          { kind: "url", name: "facebook", label: "Facebook" },
          { kind: "url", name: "instagram", label: "Instagram" },
          { kind: "url", name: "youtube", label: "YouTube" },
        ],
      },
    ],
  },
  privacy: {
    label: "Privacy policy",
    where: "/privacy",
    fields: [{ kind: "text", name: "title", label: "Title", required: true }, { kind: "text", name: "effectiveDate", label: "Effective date" }, { kind: "textarea", name: "body", label: "Text", rows: 16, required: true, hint: "A blank line starts a new paragraph. Have a lawyer review it before you rely on it." }],
  },
  terms: {
    label: "Terms of service",
    where: "/terms",
    fields: [{ kind: "text", name: "title", label: "Title", required: true }, { kind: "text", name: "effectiveDate", label: "Effective date" }, { kind: "textarea", name: "body", label: "Text", rows: 16, required: true, hint: "A blank line starts a new paragraph. Have a lawyer review it before you rely on it." }],
  },
};

export interface CollectionConfig {
  label: string;
  singular: string;
  where: string;
  fields: FieldSpec[];
  /** Main title field and an optional second line, used for the list. */
  titleKey: string;
  subKey?: string;
  hasPublished: boolean;
}

export const COLLECTION_CONFIG: Record<string, CollectionConfig> = {
  services: {
    label: "Services and pricing",
    singular: "service",
    where: "/services",
    titleKey: "title",
    subKey: "priceLabel",
    hasPublished: true,
    fields: [
      { kind: "text", name: "title", label: "Name", required: true },
      { kind: "textarea", name: "summary", label: "Short summary", rows: 2 },
      { kind: "textarea", name: "description", label: "Full description", rows: 6 },
      { kind: "strings", name: "features", label: "Features", addLabel: "Add a feature" },
      { kind: "text", name: "priceLabel", label: "Price", hint: "For example: From ₹4,999 a month, or Custom." },
      { kind: "text", name: "priceNote", label: "Price note" },
      { kind: "image", name: "imageUrl", label: "Picture" },
      order,
      pub,
    ],
  },
  posts: {
    label: "Blog and insights",
    singular: "article",
    where: "/blog",
    titleKey: "title",
    subKey: "category",
    hasPublished: true,
    fields: [
      { kind: "text", name: "title", label: "Title", required: true },
      { kind: "textarea", name: "excerpt", label: "Short summary", rows: 2 },
      { kind: "textarea", name: "body", label: "Article text", rows: 12, hint: "A blank line starts a new paragraph." },
      { kind: "image", name: "coverUrl", label: "Cover picture" },
      { kind: "select", name: "category", label: "Category", options: [["insight", "Insight"], ["industry", "Industry"], ["news", "News"], ["announcement", "Announcement"]] },
      { kind: "text", name: "author", label: "Author" },
      { kind: "date", name: "publishedAt", label: "Publish date", hint: "A future date keeps the article hidden until that day." },
      { kind: "checkbox", name: "published", label: "Publish this article", hint: "Untick to keep it as a draft." },
    ],
  },
  jobs: {
    label: "Career openings",
    singular: "opening",
    where: "/careers",
    titleKey: "title",
    subKey: "location",
    hasPublished: true,
    fields: [
      { kind: "text", name: "title", label: "Job title", required: true },
      { kind: "text", name: "department", label: "Department" },
      { kind: "text", name: "location", label: "Location" },
      { kind: "select", name: "type", label: "Type", options: [["full_time", "Full time"], ["part_time", "Part time"], ["internship", "Internship"], ["contract", "Contract"]] },
      { kind: "textarea", name: "description", label: "Description", rows: 6 },
      { kind: "strings", name: "requirements", label: "Requirements", addLabel: "Add a requirement" },
      { kind: "date", name: "closingDate", label: "Last day to apply", hint: "Leave empty for no closing date. The opening disappears after this day." },
      pub,
    ],
  },
  clients: {
    label: "Clients and partners",
    singular: "client or partner",
    where: "/clients",
    titleKey: "name",
    subKey: "kind",
    hasPublished: true,
    fields: [
      { kind: "text", name: "name", label: "Name", required: true },
      { kind: "select", name: "kind", label: "Type", options: [["client", "Client"], ["partner", "Partner"]] },
      { kind: "image", name: "logoUrl", label: "Logo" },
      { kind: "url", name: "websiteUrl", label: "Website" },
      { kind: "textarea", name: "description", label: "Short description", rows: 2 },
      order,
      pub,
    ],
  },
  testimonials: {
    label: "Testimonials",
    singular: "testimonial",
    where: "/testimonials",
    titleKey: "authorName",
    subKey: "company",
    hasPublished: true,
    fields: [
      { kind: "text", name: "authorName", label: "Name", required: true },
      { kind: "text", name: "authorRole", label: "Role" },
      { kind: "text", name: "company", label: "Company" },
      { kind: "textarea", name: "quote", label: "What they said", rows: 4, required: true, hint: "Only add real feedback you have permission to publish." },
      { kind: "select", name: "rating", label: "Rating", options: [["5", "5 stars"], ["4", "4 stars"], ["3", "3 stars"], ["2", "2 stars"], ["1", "1 star"]] },
      { kind: "image", name: "photoUrl", label: "Photo" },
      order,
      pub,
    ],
  },
  faqs: {
    label: "FAQs",
    singular: "question",
    where: "/faqs",
    titleKey: "question",
    subKey: "category",
    hasPublished: true,
    fields: [
      { kind: "text", name: "question", label: "Question", required: true },
      { kind: "textarea", name: "answer", label: "Answer", rows: 5, required: true },
      { kind: "text", name: "category", label: "Group", hint: "Questions with the same group are listed together." },
      order,
      pub,
    ],
  },
};
