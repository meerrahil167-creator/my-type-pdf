# Contributing to My Type PDF

Thank you for helping improve **My Type PDF**!

## Core Principles
1. **100% Client-Side Privacy** — Never upload user files or add analytics/tracking beacons.
2. **Zero Watermarks & Zero Friction** — Keep every tool straightforward enough for first-time users.
3. **Minimal Dependencies** — Prefer `@cantoo/pdf-lib`, `pdfjs-dist`, `jszip`, and native browser APIs.

## Adding a New Tool
1. Add tool metadata, SEO title/description, keywords, `howTo` steps, and `faqs` in `src/data/tools.js`.
2. Implement the tool mount function in `src/js/tools/` (use `safePdfText()` and `friendlyError()` from `src/js/pdf-core.js`).
3. Register the lazy loader in `src/js/tools-index.js`.
4. Run `pnpm run build` to regenerate all static SEO pages, `sitemap.xml`, and verify zero build errors.
5. Open a pull request with a brief summary and how you tested it.
