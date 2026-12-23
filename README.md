<div align="center">

<img src="./public/og-image.svg" alt="My Type PDF — 40+ Free Browser-Based PDF Tools" width="100%" />

# My Type PDF — Free Client-Side PDF Editor & Toolkit

**40+ free, private, browser-based PDF tools.**  
Zero uploads. Zero watermarks. Zero sign-ups. Zero daily limits.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-my--type--pdf.vercel.app-000000?style=for-the-badge&logo=vercel)](https://my-type-pdf.vercel.app/)
[![Tools](https://img.shields.io/badge/PDF%20Tools-40%2B%20Free-D94826?style=for-the-badge)](https://my-type-pdf.vercel.app/#all-tools)
[![Privacy](https://img.shields.io/badge/Privacy-100%25%20Client--Side-10B981?style=for-the-badge)](#why-my-type-pdf)
[![Encryption](https://img.shields.io/badge/Security-AES--256-0F172A?style=for-the-badge)](#security--privacy-tools)
[![Offline](https://img.shields.io/badge/PWA-Offline%20Ready-6366F1?style=for-the-badge)](#seo--pwa-features)
[![License: MIT](https://img.shields.io/badge/License-MIT-F59E0B?style=for-the-badge)](./LICENSE)

[**Live Website →**](https://my-type-pdf.vercel.app/) · [Explore Tools](#-all-40-free-pdf-tools) · [Why My Type PDF?](#-why-my-type-pdf) · [Quick Start](#-quick-start) · [Contributing](./CONTRIBUTING.md)

</div>

---

## Why My Type PDF?

Most online PDF editors upload your confidential contracts, bank statements, resumes, and IDs to remote cloud servers — then hit you with daily limits or paywalls.

**My Type PDF** is an open-source, privacy-first **iLovePDF, Smallpdf & Adobe Acrobat alternative** that runs **100% locally in your browser** using `@cantoo/pdf-lib`, `pdfjs-dist` (bundled worker, zero CDN dependency), `jszip`, and native browser APIs.

| Feature | My Type PDF | iLovePDF | Smallpdf | Adobe Acrobat |
|---|:---:|:---:|:---:|:---:|
| **Files never leave your device** | **Yes (100% local)** | No (cloud) | No (cloud) | Cloud sync |
| **Daily task limits** | **None** | Limited | Strict free cap | Paid |
| **Sign-up / account required** | **Never** | Optional | Often required | Required |
| **Output watermarks** | **Never** | Never | Never | Paid tiers |
| **AES-256 PDF encryption** | **Free in browser** | Server-side | Paid / limited | Paid |
| **Permanent raster redaction** | **Free in browser** | Limited | Paid | Paid Pro |
| **Offline PWA support** | **Yes** | No | Paid desktop | Desktop |
| **Price** | **$0 Forever** | Freemium | Freemium | Subscription |

---

## All 40 Free PDF Tools

Every tool ships with its own dedicated SEO landing page, a simple 3-step workspace (`Pick your file → Choose settings → Download!`), and plain-English error guidance.

### Organize & Merge
| Tool | Route | What It Does |
|---|---|---|
| **Merge PDF** | `/merge-pdf/` | Combine multiple PDFs into one file with drag-and-drop ordering |
| **Split PDF** | `/split-pdf/` | Split every page, fixed chunks, or custom ranges into a ZIP |
| **Organize Pages** | `/organize-pages/` | Visually reorder, rotate, duplicate, or delete thumbnails |
| **Rotate PDF** | `/rotate-pdf/` | Permanently rotate all or selected pages by 90°, 180°, or 270° |
| **Delete PDF Pages** | `/delete-pages/` | Click thumbnails or type ranges to remove unwanted pages |
| **Extract PDF Pages** | `/extract-pages/` | Pull selected pages into a standalone PDF |
| **Crop & Resize PDF** | `/crop-resize-pdf/` | Trim margins or resize pages to A4, Letter, Legal, A3, or A5 |
| **N-Up (Pages per Sheet)** | `/pdf-nup/` | Vector 2-up, 4-up, 6-up, or 9-up handout layouts |
| **Booklet Creator** | `/pdf-booklet/` | True saddle-stitch duplex imposition ready to fold & staple |

### Compress & Repair
| Tool | Route | What It Does |
|---|---|---|
| **Compress PDF** | `/compress-pdf/` | Lossless, Light, Balanced & Max Shrink with exact % savings |
| **PDF Size Analyzer** | `/pdf-size-analyzer/` | Inspect page weights, dimensions, images, fonts & forms |
| **Repair PDF** | `/repair-pdf/` | Structural rebuild + safe raster fallback for broken PDFs |
| **Invert PDF Colors** | `/invert-pdf/` | Full Invert, Soft Dark Reading, Sepia & Ink-Saver Grayscale |
| **Remove Blank Pages** | `/blank-page-remover/` | Auto-detect blank scans with adjustable slider & click override |

### Edit & Sign
| Tool | Route | What It Does |
|---|---|---|
| **Edit, Annotate & Sign** | `/edit-pdf/` | Draw signatures, add text, highlight, whiteout, boxes & undo |
| **Add Watermark** | `/add-watermark/` | Centered or tiled watermarks with angle, opacity, size & color |
| **Add Image / Logo Stamp** | `/stamp-image-pdf/` | Stamp PNG, JPG, or WebP logos, seals & signatures |
| **Add Page Numbers** | `/page-numbers/` | 6 corner positions, custom formats, skip cover page |
| **Headers & Footers** | `/headers-footers/` | Left/center/right slots with `{page}`, `{total}` & `{date}` |
| **Flatten PDF** | `/flatten-pdf/` | Lock fillable forms or flatten every page visually |
| **GST Invoice Generator** | `/gst-invoice/` | Auto CGST+SGST or IGST tax invoices with HSN/SAC → A4 PDF |

### Security & Privacy Tools
| Tool | Route | What It Does |
|---|---|---|
| **Encrypt PDF (AES-256)** | `/encrypt-pdf/` | Lock PDFs with real AES-256 passwords & permissions |
| **Remove Password** | `/remove-password/` | Decrypt authorized password-protected PDFs locally |
| **Redact PDF** | `/redact-pdf/` | Permanent raster blackout that destroys hidden text |
| **Fingerprint PDF** | `/fingerprint-pdf/` | Unique trace-coded & watermarked copies per recipient (ZIP) |
| **Privacy & Metadata Scanner** | `/privacy-scanner/` | Inspect, edit, or wipe hidden author/producer/XMP tags |
| **Compare PDFs** | `/compare-pdfs/` | Side-by-side compare with red pixel-diff PNG export |

### Convert, Read & Scan
| Tool | Route | What It Does |
|---|---|---|
| **Images to PDF** | `/images-to-pdf/` | Convert JPG, PNG, or WebP photos into a clean PDF |
| **PDF to JPG / PNG / ZIP** | `/pdf-to-images/` | Export crisp 1×–3× images individually or zipped |
| **Scan to PDF (Camera)** | `/scan-to-pdf/` | Phone/webcam scanner with B&W & Magic Color filters |
| **Extract Text** | `/extract-text/` | Copy/download plain text with words & reading time |
| **Text to PDF** | `/txt-to-pdf/` | Auto-wrapped, paginated PDF from notes or `.txt` files |
| **Markdown to PDF** | `/markdown-to-pdf/` | Live Markdown editor & preview → clean PDF |
| **HTML to PDF** | `/html-to-pdf/` | Sandboxed HTML preview → local PDF or print |
| **CSV to PDF Table** | `/csv-to-pdf/` | Zebra-striped tables with repeating header rows |
| **PDF to CSV Extractor** | `/pdf-to-csv/` | Coordinate-based table extraction for Excel/Sheets |
| **PDF to HTML** | `/pdf-to-html/` | Clean responsive standalone `.html` conversion |
| **PDF to Audio Reader** | `/pdf-to-audio/` | Built-in browser TTS reader with voice & speed control |

### Automation & Workflows
| Tool | Route | What It Does |
|---|---|---|
| **PDF Workflow Builder** | `/pdf-workflow/` | Chain Rotate, Metadata Strip, Flatten, Watermark, Page Numbers, Compress & AES-256 Encrypt in one pass |
| **Batch PDF Processor** | `/batch-pdf/` | Queue dozens of PDFs and export all processed files in one ZIP |

---

## SEO & PWA Features

- **53 pre-generated static HTML pages** (Homepage, 40 Tool pages, Guides index + 8 tutorials, 3 competitor comparison pages)
- **185 validated JSON-LD structured data blocks** (`WebApplication`, `Organization`, `WebSite`, `ItemList`, `FAQPage`, `HowTo`, `Article`, `BreadcrumbList`)
- Auto-generated `sitemap.xml`, `robots.txt`, `manifest.json`, SVG favicon, OG social preview image (`public/og-image.svg`), and offline Service Worker (`public/sw.js`)
- **Premium Studio Theme**: Obsidian Ink dark mode & Warm Alabaster light mode + 4 live selectable accent palettes (**Vermilion**, **Indigo**, **Emerald**, **Amber Gold**) with zero flash on load

---

## Quick Start

```bash
git clone https://github.com/meerrahil167-creator/my-type-pdf.git
cd my-type-pdf
pnpm install
pnpm run dev
```

### Scripts
```bash
pnpm run generate   # Regenerate all 53 static HTML pages, sitemap.xml, robots.txt, manifest.json & sw.js
pnpm run build      # Generate SEO pages & compile production Vite bundle into dist/
pnpm run preview    # Preview the built dist/ site locally
```

### Configure Your Domain
Edit `url` in [`src/data/site-config.js`](./src/data/site-config.js) and run `pnpm run build`. Every canonical URL, `hreflang`, Open Graph tag, JSON-LD schema, `sitemap.xml`, and `robots.txt` updates automatically.

---

## Deploy in 60 Seconds

Works out of the box on **Vercel**, **Netlify**, and **Cloudflare Pages**:
- **Build Command:** `pnpm run build`
- **Output Directory:** `dist`

---

## Tech Stack

- **Bundler:** [Vite 8](https://vite.dev/) (multi-page static build + lazy code-splitting)
- **PDF Engine:** [`@cantoo/pdf-lib`](https://www.npmjs.com/package/@cantoo/pdf-lib) (pure JS editing + native AES-256 encryption/decryption)
- **Renderer:** [`pdfjs-dist`](https://mozilla.github.io/pdf.js/) (bundled local worker — zero CDN calls)
- **Archives:** [`jszip`](https://stuk.github.io/jszip/) (client-side ZIP packaging)
- **UI:** Vanilla HTML, CSS & ES Modules (zero framework bloat)

---

## Contributing

Contributions, bug reports, and new client-side PDF tools are welcome! Check out [CONTRIBUTING.md](./CONTRIBUTING.md) to get started.

## License

Released under the [MIT License](./LICENSE).

<div align="center">
  <sub>If My Type PDF saves you from a paywall or cloud upload, consider giving this repo a ⭐!</sub>
</div>
