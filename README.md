# My Type PDF

**My Type PDF** is a free, privacy-first, client-side PDF toolkit built with Vanilla HTML, CSS, ES Modules, and Vite. Every PDF operation runs locally in the user's browser — **zero uploads, zero watermarks, zero sign-ups**.

## Features (40 Real Client-Side Tools)

- **Organize & Merge**: Merge PDF, Split PDF (ZIP), Organize Pages (drag & drop visual thumbnails), Rotate PDF, Delete Pages, Extract Pages, Crop & Resize PDF (A4/Letter/Legal/A3/A5 or margin crop), N-Up (2/4/6/9 pages per sheet), Booklet Creator (saddle-stitch print imposition)
- **Compress & Repair**: Compress PDF (Balanced / Max Shrink / Light / Lossless cleanup with before/after savings), PDF Size Analyzer, Repair PDF, Invert PDF Colors (Dark Mode / Soft Dark / Sepia / Grayscale), Remove Blank Pages (auto brightness detection)
- **Edit & Sign**: Edit, Annotate & Sign (freehand signature, text, highlight, whiteout, boxes), Add Watermark (centered or tiled), Add Image / Logo Stamp, Page Numbers, Headers & Footers (`{page}`, `{total}`, `{date}`), Flatten PDF (form or visual raster), GST Invoice Generator (auto CGST+SGST / IGST)
- **Security & Privacy**: Encrypt PDF (**AES-256**), Remove Password, Redact PDF (permanent raster wipe), Fingerprint PDF (uniquely traced recipient copies in ZIP), Privacy & Metadata Scanner, Compare PDFs (side-by-side + pixel-diff highlight PNG export)
- **Convert & Extract**: Images to PDF (JPG/PNG/WebP), PDF to JPG/PNG/ZIP (1x–3x DPI), Scan to PDF (Camera + B&W/Color filters), Extract Text, Text to PDF, Markdown to PDF (live preview), HTML to PDF (sandboxed preview), CSV to PDF Table, PDF to CSV Extractor, PDF to HTML, PDF to Audio Reader (browser TTS)
- **Workflows**: Multi-step PDF Workflow Builder with presets (*Email Ready*, *Confidential Share*, *Print Prep*) + Batch PDF Processor (bulk actions → ZIP)

## SEO & PWA

- **53 pre-generated static HTML pages** (homepage, 40 tool pages, guides index + 8 articles, 3 competitor comparisons)
- **125 validated JSON-LD blocks** (`WebApplication`, `Organization`, `WebSite`, `ItemList`, `FAQPage`, `HowTo`, `Article`, `BreadcrumbList`)
- Auto-generated `sitemap.xml`, `robots.txt`, `manifest.json`, SVG favicon, OG image, and offline Service Worker (`sw.js`)
- Porcelain Light / Obsidian Dark theme with zero flash on load

## Commands

```bash
pnpm run dev       # Generate SEO pages & start Vite dev server
pnpm run generate  # Regenerate all static HTML pages, sitemap.xml, robots.txt, manifest.json, sw.js
pnpm run build     # Generate pages & build production bundle into dist/
pnpm run preview   # Preview the built dist/ site locally
```

## Changing Your Domain

Edit `url` in `src/data/site-config.js`, then run `pnpm run build`. Every canonical URL, `hreflang`, Open Graph URL, JSON-LD schema, `sitemap.xml`, and `robots.txt` updates automatically.

## Deploying

Deploy the `dist/` folder directly to **Cloudflare Pages**, **Vercel**, or **Netlify** with:
- Build command: `pnpm run build`
- Output directory: `dist`
