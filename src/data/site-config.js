/**
 * Central site configuration for My Type PDF.
 * Update `url` here and re-run `pnpm run generate` to update every
 * canonical link, Open Graph tag, JSON-LD schema, sitemap.xml, and robots.txt.
 */
export const SITE = {
  name: "My Type PDF",
  shortName: "MyTypePDF",
  tagline: "Free, Private, Client-Side PDF Toolkit",
  description:
    "My Type PDF offers 40+ free browser-based PDF tools with zero uploads, zero watermarks, and zero sign-ups. Merge, split, compress, edit, sign, redact, encrypt (AES-256), scan, batch process, generate GST invoices, and convert Markdown/HTML/CSV/Images locally on your device.",
  url: "https://my-type-pdf.vercel.app",
  email: "hello@mytypepdf.com",
  author: "My Type PDF",
  locale: "en_US",
  year: 2026,
  themeDark: "#0B0B0F",
  themeLight: "#F7F5F0",
  accent: "#D94826",
  socialHandle: "@mytypepdf",
  googleSiteVerification: "SKN2qxwe0atlQQvzS__NIX3fT96Hh_jT-CVBdQZGe98",
};

export const CATEGORIES = [
  { id: "all", label: "All Tools", description: "Every client-side PDF utility" },
  { id: "organize", label: "Organize & Merge", description: "Combine, split, reorder, rotate, crop & resize pages" },
  { id: "optimize", label: "Compress & Repair", description: "Shrink file sizes, analyze bloat, invert colors & rebuild PDFs" },
  { id: "edit", label: "Edit & Sign", description: "Annotate, sign, watermark, number pages, headers & flatten" },
  { id: "security", label: "Security & Privacy", description: "AES-256 encrypt, unlock, redact, compare & scrub metadata" },
  { id: "convert", label: "Convert & Extract", description: "Turn PDFs into images/text or build PDFs from images & text" },
  { id: "workflow", label: "Workflows", description: "Chain multiple PDF steps into a single automated pass" },
];
