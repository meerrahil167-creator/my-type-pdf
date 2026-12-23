import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SITE, CATEGORIES } from "../src/data/site-config.js";
import { TOOLS, TOOLS_BY_SLUG } from "../src/data/tools.js";
import { GUIDES } from "../src/data/guides.js";
import { COMPARISONS } from "../src/data/comparisons.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TODAY = "2026-12-23";

const ICONS = {
  merge: `<path d="M8 6h8M8 12h8M8 18h8M4 6l2 2-2 2M4 14l2 2-2 2"/>`,
  split: `<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>`,
  grid: `<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>`,
  rotate: `<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>`,
  trash: `<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6m5 0V4h4v2"/>`,
  extract: `<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M12 18v-6M9 15l3-3 3 3"/>`,
  crop: `<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>`,
  compress: `<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/>`,
  chart: `<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>`,
  wrench: `<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>`,
  contrast: `<circle cx="12" cy="12" r="10"/><path d="M12 2a10 10 0 0 0 0 20V2z" fill="currentColor" stroke="none"/>`,
  pen: `<path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>`,
  stamp: `<path d="M5 20h14M7 16h10l1-4H6l1 4zm3-4V7a2 2 0 1 1 4 0v5"/>`,
  hash: `<line x1="4" y1="9" x2="20" y2="9"/><line x1="4" y1="15" x2="20" y2="15"/><line x1="10" y1="3" x2="8" y2="21"/><line x1="16" y1="3" x2="14" y2="21"/>`,
  layout: `<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/>`,
  layers: `<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>`,
  lock: `<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>`,
  unlock: `<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>`,
  "shield-off": `<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="8" y1="12" x2="16" y2="12"/>`,
  search: `<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>`,
  compare: `<rect x="2" y="4" width="8" height="16" rx="1"/><rect x="14" y="4" width="8" height="16" rx="1"/>`,
  "image-plus": `<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>`,
  image: `<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>`,
  "file-text": `<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>`,
  type: `<polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/>`,
  workflow: `<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="15" width="6" height="6" rx="1"/><path d="M9 6h4a2 2 0 0 1 2 2v7"/>`,
  code: `<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>`,
  globe: `<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>`,
  table: `<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/>`,
  headphones: `<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>`,
  camera: `<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>`,
  receipt: `<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><line x1="8" y1="10" x2="16" y2="10"/><line x1="8" y1="14" x2="16" y2="14"/>`,
  book: `<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>`,
  sparkles: `<path d="M12 3l1.9 5.8L20 10.7l-5.8 1.9L12 18.4l-1.9-5.8L4 10.7l5.8-1.9z"/>`,
  fingerprint: `<path d="M2 12C2 6.5 6.5 2 12 2a10 10 0 0 1 8 4"/><path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"/><path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/>`,
};

function iconSvg(name, size = 21) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS["file-text"]}</svg>`;
}

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function writeFile(relPath, content) {
  const full = path.join(ROOT, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, "utf8");
}

function jsonLd(obj) {
  return `<script type="application/ld+json">${JSON.stringify(obj)}</script>`;
}

function themeBootScript() {
  return `<script>(function(){try{var p=localStorage.getItem("mytypepdf-theme");var l=p==="light"||(p!=="dark"&&window.matchMedia&&window.matchMedia("(prefers-color-scheme: light)").matches);if(l){document.documentElement.classList.add("light");var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content","${SITE.themeLight}");}var a=localStorage.getItem("mytypepdf-accent");if(a)document.documentElement.setAttribute("data-accent",a);}catch(e){}})();</script>`;
}

function headerHtml(active = "") {
  return `<a class="skip-link" href="#main">Skip to main content</a>
<header class="site-header">
  <div class="container header-inner">
    <a class="brand" href="/" aria-label="${esc(SITE.name)} Home">
      <img class="brand-mark" src="/favicon.svg" alt="${esc(SITE.name)} logo" width="32" height="32">
      <span>${esc(SITE.name)}</span>
    </a>
    <nav class="nav-links" id="primary-nav" aria-label="Primary navigation">
      <a href="/#all-tools" class="${active === "home" ? "active" : ""}">All Tools</a>
      <a href="/merge-pdf/" class="${active === "merge-pdf" ? "active" : ""}">Merge</a>
      <a href="/compress-pdf/" class="${active === "compress-pdf" ? "active" : ""}">Compress</a>
      <a href="/edit-pdf/" class="${active === "edit-pdf" ? "active" : ""}">Edit &amp; Sign</a>
      <a href="/encrypt-pdf/" class="${active === "encrypt-pdf" ? "active" : ""}">Encrypt</a>
      <a href="/pdf-workflow/" class="${active === "pdf-workflow" ? "active" : ""}">Workflows</a>
      <a href="/guides/" class="${active === "guides" ? "active" : ""}">Guides</a>
    </nav>
    <div class="header-actions">
      <div class="accent-picker" role="group" aria-label="Studio accent color">
        <button type="button" class="accent-dot active" data-swatch="vermilion" title="Vermilion" aria-label="Vermilion accent"></button>
        <button type="button" class="accent-dot" data-swatch="indigo" title="Indigo" aria-label="Indigo accent"></button>
        <button type="button" class="accent-dot" data-swatch="emerald" title="Emerald" aria-label="Emerald accent"></button>
        <button type="button" class="accent-dot" data-swatch="amber" title="Amber Gold" aria-label="Amber accent"></button>
      </div>
      <button type="button" class="icon-btn" id="theme-toggle" aria-label="Toggle light/dark theme"></button>
      <button type="button" class="icon-btn mobile-menu-btn" id="mobile-menu-btn" aria-label="Open menu" aria-expanded="false" aria-controls="primary-nav">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
      </button>
    </div>
  </div>
</header>`;
}

function footerHtml() {
  const popular = ["merge-pdf", "split-pdf", "compress-pdf", "edit-pdf", "encrypt-pdf", "redact-pdf"].map((s) => TOOLS_BY_SLUG[s]);
  const more = ["organize-pages", "batch-pdf", "gst-invoice", "scan-to-pdf", "markdown-to-pdf", "pdf-workflow"].map((s) => TOOLS_BY_SLUG[s]);
  return `<footer class="site-footer">
  <div class="container">
    <div class="footer-grid">
      <div class="footer-col">
        <a class="brand" href="/" style="margin-bottom:10px;display:inline-flex">
          <img class="brand-mark" src="/favicon.svg" alt="" width="28" height="28">
          <span>${esc(SITE.name)}</span>
        </a>
        <p style="font-size:0.88rem;color:var(--text-muted);margin:8px 0 0;max-width:300px">
          100% browser-based PDF toolkit. Zero uploads, zero watermarks, zero sign-ups — your files never leave your device.
        </p>
      </div>
      <div class="footer-col">
        <h4>Popular Tools</h4>
        <ul>${popular.map((t) => `<li><a href="/${t.slug}/">${esc(t.name)}</a></li>`).join("")}</ul>
      </div>
      <div class="footer-col">
        <h4>More Tools</h4>
        <ul>${more.map((t) => `<li><a href="/${t.slug}/">${esc(t.name)}</a></li>`).join("")}</ul>
      </div>
      <div class="footer-col">
        <h4>Resources &amp; Compare</h4>
        <ul>
          <li><a href="/guides/">PDF Guides &amp; Tips</a></li>
          ${COMPARISONS.map((c) => `<li><a href="/${c.slug}/">vs. ${esc(c.competitor)}</a></li>`).join("")}
          <li><a href="/sitemap.xml">Sitemap</a></li>
        </ul>
      </div>
    </div>
    <div class="footer-bottom">
      <span>&copy; ${SITE.year} ${esc(SITE.name)}. Built for privacy-first document work.</span>
      <span>Client-Side · AES-256 · Offline PWA Ready</span>
    </div>
  </div>
</footer>`;
}

function pageShell({ canonicalPath, title, description, keywords = "", schemas = [], active = "", body }) {
  const canonical = `${SITE.url}${canonicalPath}`;
  return `<!DOCTYPE html>
<html lang="en" prefix="og: http://ogp.me/ns#">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(title)}</title>
  <meta name="title" content="${esc(title)}">
  <meta name="description" content="${esc(description)}">
  ${keywords ? `<meta name="keywords" content="${esc(keywords)}">` : ""}
  <meta name="author" content="${esc(SITE.author)}">
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
  ${SITE.googleSiteVerification ? `<meta name="google-site-verification" content="${esc(SITE.googleSiteVerification)}">` : ""}
  <meta name="theme-color" content="${SITE.themeDark}">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="${esc(SITE.shortName)}">
  <meta name="application-name" content="${esc(SITE.name)}">
  <link rel="canonical" href="${canonical}">
  <link rel="alternate" hreflang="en" href="${canonical}">
  <link rel="alternate" hreflang="x-default" href="${canonical}">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="manifest" href="/manifest.json">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${canonical}">
  <meta property="og:site_name" content="${esc(SITE.name)}">
  <meta property="og:locale" content="${SITE.locale}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:image" content="${SITE.url}/og-image.svg">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${SITE.url}/og-image.svg">
  ${themeBootScript()}
  ${schemas.map(jsonLd).join("\n  ")}
  <script type="module" src="/src/js/app.js"></script>
</head>
<body>
  ${headerHtml(active)}
  <main id="main">
    ${body}
  </main>
  ${footerHtml()}
</body>
</html>
`;
}

function toolCardHtml(t) {
  const hay = `${t.name} ${t.shortName} ${t.category} ${t.summary} ${t.keywords}`.toLowerCase();
  return `<a class="tool-card" href="/${t.slug}/" data-tool-card data-cat="${t.category}" data-search="${esc(hay)}">
  <div class="tool-card-top">
    <span class="tool-icon" style="background:${t.color}">${iconSvg(t.icon, 21)}</span>
    ${t.badge ? `<span class="tool-badge">${esc(t.badge)}</span>` : ""}
  </div>
  <h3>${esc(t.name)}</h3>
  <p>${esc(t.summary)}</p>
  <div class="tool-card-meta">
    <span>Local · Free</span>
    <span>Open tool →</span>
  </div>
</a>`;
}

const HOME_FAQS = [
  { q: "Is My Type PDF really 100% private and upload-free?", a: "Yes. Every tool runs locally inside your browser using JavaScript, HTML5 Canvas, pdf-lib, and PDF.js. Your PDFs never touch an external server." },
  { q: "Does My Type PDF add watermarks or require sign-up?", a: "Never. There are no accounts, no subscriptions, no daily task caps, and zero watermarks added to your exported documents." },
  { q: "Can I password-protect PDFs with real encryption?", a: "Yes. Our Encrypt PDF tool applies genuine AES-256 encryption directly in browser memory, and Remove Password decrypts authorized files locally." },
  { q: "Does My Type PDF work offline?", a: "Yes. Once loaded, our Service Worker caches the app shell so your tools keep working without an active internet connection." },
  { q: "How is Redact PDF different from drawing a black box?", a: "Drawing a black shape leaves selectable text hidden beneath it. Our Redact tool permanently rasterizes redacted pages so covered text is completely removed." },
];

const sitemapEntries = [];
function trackUrl(loc, priority = "0.8", changefreq = "weekly") {
  sitemapEntries.push({ loc: `${SITE.url}${loc}`, priority, changefreq, lastmod: TODAY });
}

// 1. Homepage
{
  trackUrl("/", "1.0", "weekly");
  const schemas = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: SITE.name,
      url: SITE.url,
      logo: `${SITE.url}/favicon.svg`,
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: SITE.name,
      url: SITE.url,
      description: SITE.description,
    },
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: SITE.name,
      url: SITE.url,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any (Web Browser)",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      featureList: TOOLS.map((t) => t.name).join(", "),
    },
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: `${SITE.name} Tools`,
      numberOfItems: TOOLS.length,
      itemListElement: TOOLS.map((t, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: t.name,
        url: `${SITE.url}/${t.slug}/`,
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: HOME_FAQS.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  ];

  const body = `
  <section class="hero">
    <div class="container">
      <div class="hero-badge">100% Client-Side · Zero Uploads · Free Forever</div>
      <h1>Every PDF tool you need.<br><span class="accent">Right in your browser.</span></h1>
      <p class="hero-lead">
        Merge, split, compress, edit, sign, redact, encrypt with AES-256, and convert PDFs privately on your device. No accounts, no watermarks, no daily limits.
      </p>
      <div class="hero-cta-row">
        <a class="btn btn-primary btn-lg" href="#all-tools">Explore ${TOOLS.length} Free Tools</a>
        <a class="btn btn-secondary btn-lg" href="/pdf-workflow/">Try Workflow Builder</a>
      </div>
      <div class="hero-stats" role="list" aria-label="Key highlights">
        <div class="hero-stat" role="listitem"><strong>${TOOLS.length}+</strong><span>Free Tools</span></div>
        <div class="hero-stat" role="listitem"><strong>0</strong><span>File Uploads</span></div>
        <div class="hero-stat" role="listitem"><strong>AES-256</strong><span>Local Crypto</span></div>
        <div class="hero-stat" role="listitem"><strong>Offline</strong><span>PWA Ready</span></div>
      </div>
      <div class="quick-picks" aria-label="Popular tasks in plain words">
        <span class="quick-label">Quick start:</span>
        <a class="quick-chip" href="/merge-pdf/">Join PDFs</a>
        <a class="quick-chip" href="/compress-pdf/">Make Smaller</a>
        <a class="quick-chip" href="/delete-pages/">Remove Pages</a>
        <a class="quick-chip" href="/edit-pdf/">Write or Sign</a>
        <a class="quick-chip" href="/images-to-pdf/">Photos → PDF</a>
        <a class="quick-chip" href="/encrypt-pdf/">Lock Password</a>
      </div>
    </div>
  </section>

  <section class="tools-section" id="all-tools">
    <div class="container">
      <div class="filter-bar">
        <div class="search-wrap">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input id="tool-search" class="search-input" type="search" placeholder="Search ${TOOLS.length} tools (merge, compress, invoice, scan…)">
          <span class="search-kbd" aria-hidden="true">/</span>
        </div>
        <div class="category-pills" role="tablist" aria-label="Tool categories">
          ${CATEGORIES.map((c, i) => `<button type="button" class="pill ${i === 0 ? "active" : ""}" data-filter-cat="${c.id}">${esc(c.label)}</button>`).join("")}
        </div>
      </div>
      <div class="tools-grid">
        ${TOOLS.map(toolCardHtml).join("\n")}
      </div>
      <p id="tools-empty" style="display:none;text-align:center;color:var(--text-muted);padding:30px 0">No matching PDF tools found. Try a different search term.</p>
    </div>
  </section>

  <section class="content-section">
    <div class="container">
      <h2 class="section-title">Why people switch to ${esc(SITE.name)}</h2>
      <p class="section-lead">Traditional PDF websites send your private contracts, IDs, and bank statements to someone else's cloud. We run everything inside your own browser tab.</p>
      <div class="features-grid">
        <div class="feature-card"><h3>Zero-Upload Architecture</h3><p>PDF parsing, rendering, editing, and encryption happen directly in local browser memory. Disconnect your Wi-Fi and it still works.</p></div>
        <div class="feature-card"><h3>True Security Tools</h3><p>Lock PDFs with real AES-256 cryptography, permanently wipe redactions via raster flattening, and strip leaking author metadata.</p></div>
        <div class="feature-card"><h3>Multi-Step Workflows</h3><p>Chain rotation, watermarking, page numbers, metadata scrubbing, compression, and encryption into one click without re-downloading.</p></div>
        <div class="feature-card"><h3>No Friction, Ever</h3><p>No email sign-up, no 2-file daily limit, no watermarked exports, and instant light Porcelain / dark Obsidian reading modes.</p></div>
      </div>
    </div>
  </section>

  <section class="content-section">
    <div class="container">
      <h2 class="section-title">Guides &amp; Comparisons</h2>
      <p class="section-lead">Practical tutorials on private PDF editing plus side-by-side comparisons against cloud PDF platforms.</p>
      <div class="tools-grid">
        ${COMPARISONS.map((c) => `<a class="tool-card" href="/${c.slug}/"><span class="tool-badge" style="align-self:flex-start">Comparison</span><h3>${esc(SITE.name)} vs. ${esc(c.competitor)}</h3><p>${esc(c.heroLead)}</p><div class="tool-card-meta"><span>Read comparison</span><span>→</span></div></a>`).join("")}
        ${GUIDES.slice(0, 3).map((g) => `<a class="tool-card" href="/guides/${g.slug}/"><span class="tool-badge" style="align-self:flex-start">Guide</span><h3>${esc(g.title)}</h3><p>${esc(g.description)}</p><div class="tool-card-meta"><span>${esc(g.readTime)}</span><span>Read →</span></div></a>`).join("")}
      </div>
    </div>
  </section>

  <section class="content-section">
    <div class="container">
      <h2 class="section-title">Frequently Asked Questions</h2>
      <div class="faq-list">
        ${HOME_FAQS.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("")}
      </div>
    </div>
  </section>`;

  writeFile(
    "index.html",
    pageShell({
      canonicalPath: "/",
      title: `${SITE.name} — Free Online PDF Tools, No Upload, No Watermark`,
      description: SITE.description,
      keywords: "my type pdf, free pdf tools online, merge pdf no upload, compress pdf free, edit pdf without watermark, encrypt pdf aes 256, redact pdf online free, offline pdf editor",
      schemas,
      active: "home",
      body,
    })
  );
}

// 2. Individual Tool Pages
for (const tool of TOOLS) {
  trackUrl(`/${tool.slug}/`, "0.9", "monthly");
  const relatedTools = (tool.related || []).map((s) => TOOLS_BY_SLUG[s]).filter(Boolean);
  const schemas = [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: `${tool.name} — ${SITE.name}`,
      url: `${SITE.url}/${tool.slug}/`,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any (Web Browser)",
      description: tool.seoDescription,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: SITE.name, item: `${SITE.url}/` },
        { "@type": "ListItem", position: 2, name: tool.name, item: `${SITE.url}/${tool.slug}/` },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "HowTo",
      name: `How to use ${tool.name} online for free`,
      description: tool.summary,
      step: tool.howTo.map((s, i) => ({
        "@type": "HowToStep",
        position: i + 1,
        name: s.title,
        text: s.text,
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: tool.faqs.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  ];

  const body = `
  <div class="container">
    <nav class="breadcrumbs" aria-label="Breadcrumb">
      <a href="/">Home</a><span>/</span><a href="/#all-tools">Tools</a><span>/</span><span>${esc(tool.name)}</span>
    </nav>
    <section class="tool-hero">
      <div class="tool-hero-icon" style="background:${tool.color}">${iconSvg(tool.icon, 28)}</div>
      <h1>${esc(tool.name)}</h1>
      <p>${esc(tool.summary)}</p>
      <div class="privacy-pill">● 100% Local · Zero Uploads · No Watermark</div>
    </section>

    <section class="workspace-card" aria-label="${esc(tool.name)} workspace">
      <div class="easy-steps" aria-label="Easy 3-step guide">
        <span class="easy-step"><b>1</b> Pick your file</span>
        <span class="easy-arrow" aria-hidden="true">→</span>
        <span class="easy-step"><b>2</b> Choose settings</span>
        <span class="easy-arrow" aria-hidden="true">→</span>
        <span class="easy-step"><b>3</b> Download!</span>
      </div>
      <div id="tool-workspace" data-tool="${tool.slug}">
        <p style="text-align:center;color:var(--text-muted);padding:20px">Loading ${esc(tool.name)} workspace…</p>
      </div>
    </section>
  </div>

  <section class="content-section">
    <div class="container">
      <h2 class="section-title">How to use ${esc(tool.name)}</h2>
      <div class="steps-grid">
        ${tool.howTo.map((s, i) => `<div class="step-card"><span class="step-index">${i + 1}</span><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></div>`).join("")}
      </div>
    </div>
  </section>

  <section class="content-section">
    <div class="container">
      <h2 class="section-title">Frequently Asked Questions</h2>
      <div class="faq-list">
        ${tool.faqs.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("")}
      </div>
    </div>
  </section>

  ${relatedTools.length ? `<section class="content-section">
    <div class="container">
      <h2 class="section-title">Related PDF Tools</h2>
      <div class="tools-grid">${relatedTools.map(toolCardHtml).join("\n")}</div>
    </div>
  </section>` : ""}`;

  writeFile(
    `${tool.slug}/index.html`,
    pageShell({
      canonicalPath: `/${tool.slug}/`,
      title: tool.seoTitle,
      description: tool.seoDescription,
      keywords: tool.keywords,
      schemas,
      active: tool.slug,
      body,
    })
  );
}

// 3. Guides Index + Individual Articles
trackUrl("/guides/", "0.7", "weekly");
writeFile(
  "guides/index.html",
  pageShell({
    canonicalPath: "/guides/",
    title: `PDF Guides & Tutorials — ${SITE.name}`,
    description: "Free step-by-step guides on merging, compressing, redacting, encrypting, and automating PDFs privately in your browser.",
    active: "guides",
    schemas: [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: SITE.name, item: `${SITE.url}/` },
          { "@type": "ListItem", position: 2, name: "Guides", item: `${SITE.url}/guides/` },
        ],
      },
    ],
    body: `<div class="container" style="padding:36px 20px 60px">
      <h1 style="font-size:clamp(2rem,4vw,2.7rem);letter-spacing:-0.03em;margin:0 0 10px">PDF Guides &amp; How-Tos</h1>
      <p style="color:var(--text-muted);max-width:620px;margin:0 0 28px">Practical tutorials for handling sensitive documents privately, cutting file size, and automating PDF workflows.</p>
      <div class="tools-grid">
        ${GUIDES.map((g) => `<a class="tool-card" href="/guides/${g.slug}/"><span class="tool-badge" style="align-self:flex-start">${esc(g.readTime)}</span><h3>${esc(g.title)}</h3><p>${esc(g.description)}</p><div class="tool-card-meta"><span>${g.date}</span><span>Read guide →</span></div></a>`).join("")}
      </div>
    </div>`,
  })
);

for (const g of GUIDES) {
  trackUrl(`/guides/${g.slug}/`, "0.7", "monthly");
  const targetTool = TOOLS_BY_SLUG[g.toolSlug];
  writeFile(
    `guides/${g.slug}/index.html`,
    pageShell({
      canonicalPath: `/guides/${g.slug}/`,
      title: `${g.title} | ${SITE.name}`,
      description: g.description,
      active: "guides",
      schemas: [
        {
          "@context": "https://schema.org",
          "@type": "Article",
          headline: g.title,
          description: g.description,
          datePublished: g.date,
          author: { "@type": "Organization", name: SITE.name },
          publisher: { "@type": "Organization", name: SITE.name },
        },
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: SITE.name, item: `${SITE.url}/` },
            { "@type": "ListItem", position: 2, name: "Guides", item: `${SITE.url}/guides/` },
            { "@type": "ListItem", position: 3, name: g.title, item: `${SITE.url}/guides/${g.slug}/` },
          ],
        },
      ],
      body: `<div class="container">
        <article class="article-wrap">
          <nav class="breadcrumbs"><a href="/">Home</a><span>/</span><a href="/guides/">Guides</a><span>/</span><span>Article</span></nav>
          <p style="font-size:0.84rem;color:var(--text-faint);margin:10px 0 0">${g.date} · ${esc(g.readTime)}</p>
          <h1>${esc(g.title)}</h1>
          <p style="font-size:1.1rem">${esc(g.description)}</p>
          ${g.sections.map((s) => `<h2>${esc(s.heading)}</h2><p>${esc(s.body)}</p>`).join("")}
          ${targetTool ? `<div class="feature-card" style="margin-top:34px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px">
            <div><h3 style="margin:0 0 4px">Try ${esc(targetTool.name)} free</h3><p style="margin:0;color:var(--text-muted)">Runs 100% locally in your browser — zero uploads.</p></div>
            <a class="btn btn-primary" href="/${targetTool.slug}/">Open ${esc(targetTool.shortName)} →</a>
          </div>` : ""}
        </article>
      </div>`,
    })
  );
}

// 4. Competitor Comparison Pages
for (const c of COMPARISONS) {
  trackUrl(`/${c.slug}/`, "0.8", "monthly");
  writeFile(
    `${c.slug}/index.html`,
    pageShell({
      canonicalPath: `/${c.slug}/`,
      title: c.title,
      description: c.description,
      keywords: `${c.competitor.toLowerCase()} alternative free, private ${c.competitor.toLowerCase()} alternative, my type pdf vs ${c.competitor.toLowerCase()}`,
      schemas: [
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: SITE.name, item: `${SITE.url}/` },
            { "@type": "ListItem", position: 2, name: `${c.competitor} Alternative`, item: `${SITE.url}/${c.slug}/` },
          ],
        },
      ],
      body: `<div class="container" style="padding:36px 20px 64px">
        <nav class="breadcrumbs"><a href="/">Home</a><span>/</span><span>${esc(c.competitor)} Alternative</span></nav>
        <div class="tool-hero" style="padding-top:16px">
          <div class="hero-badge">${esc(SITE.name)} vs. ${esc(c.competitor)}</div>
          <h1>${esc(c.heroHeadline)}</h1>
          <p>${esc(c.heroLead)}</p>
        </div>
        <div class="table-wrap" style="max-width:860px;margin:16px auto 34px">
          <table class="cmp-table">
            <thead><tr><th>Feature</th><th>${esc(SITE.name)}</th><th>${esc(c.competitor)}</th></tr></thead>
            <tbody>
              ${c.rows.map((r) => `<tr><td><strong>${esc(r.feature)}</strong></td><td class="cmp-yes">${esc(r.us)}</td><td style="color:var(--text-muted)">${esc(r.them)}</td></tr>`).join("")}
            </tbody>
          </table>
        </div>
        <div style="text-align:center">
          <a class="btn btn-primary btn-lg" href="/#all-tools">Try All ${TOOLS.length} Free Tools →</a>
        </div>
      </div>`,
    })
  );
}

// 5. sitemap.xml
writeFile(
  "public/sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapEntries
  .map(
    (e) => `  <url>
    <loc>${e.loc}</loc>
    <lastmod>${e.lastmod}</lastmod>
    <changefreq>${e.changefreq}</changefreq>
    <priority>${e.priority}</priority>
  </url>`
  )
  .join("\n")}
</urlset>
`
);

// 6. robots.txt
writeFile(
  "public/robots.txt",
  `User-agent: *
Allow: /

Sitemap: ${SITE.url}/sitemap.xml
`
);

// 7. manifest.json (PWA)
writeFile(
  "public/manifest.json",
  JSON.stringify(
    {
      name: `${SITE.name} — Free Client-Side PDF Toolkit`,
      short_name: SITE.shortName,
      description: SITE.description,
      start_url: "/",
      display: "standalone",
      background_color: SITE.themeDark,
      theme_color: SITE.themeDark,
      icons: [
        {
          src: "/favicon.svg",
          sizes: "any",
          type: "image/svg+xml",
          purpose: "any maskable",
        },
      ],
    },
    null,
    2
  )
);

// 8. sw.js (Offline-capable Service Worker)
writeFile(
  "public/sw.js",
  `const CACHE = "mytypepdf-v3";
const PRECACHE = ["/", "/favicon.svg", "/manifest.json"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || !req.url.startsWith(self.location.origin)) return;
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res.ok && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached || caches.match("/"));
      return cached || network;
    })
  );
});
`
);

console.log(`Generated ${sitemapEntries.length} SEO HTML pages + sitemap.xml + robots.txt + manifest.json + sw.js.`);
