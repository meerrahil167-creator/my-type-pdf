import * as pdfjsLib from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { PDFDocument, rgb } from "@cantoo/pdf-lib";

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

export { pdfjsLib, PDFDocument, rgb };

/** Read a File into a standalone Uint8Array copy. */
export async function readFileBytes(file) {
  const buf = await file.arrayBuffer();
  return new Uint8Array(buf);
}

/** Load a PDF into pdf-lib (supports optional password for encrypted PDFs). */
export async function loadPdfLib(bytes, options = {}) {
  return PDFDocument.load(bytes, {
    ignoreEncryption: false,
    updateMetadata: false,
    ...options,
  });
}

/** Load a PDF into PDF.js with a fresh slice so workers never detach caller buffers. */
export async function loadPdfJs(bytes, password = undefined) {
  if (!bytes || !bytes.length) throw new Error("The selected file is empty.");
  const data = bytes instanceof Uint8Array ? bytes.slice() : new Uint8Array(bytes.slice(0));
  const loadingTask = pdfjsLib.getDocument({
    data,
    password,
    useSystemFonts: true,
    isEvalSupported: false,
  });
  return loadingTask.promise;
}

/** Render a single PDF.js page (1-indexed) onto a canvas and return it. */
export async function renderPageToCanvas(pdfJsDoc, pageNum, scale = 1.2, existingCanvas = null) {
  const page = await pdfJsDoc.getPage(pageNum);
  const viewport = page.getViewport({ scale });
  const canvas = existingCanvas || document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport }).promise;
  return { canvas, width: viewport.width, height: viewport.height, page };
}

/** Trigger browser download for a Blob. */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Trigger browser download for raw PDF bytes. */
export function downloadPdfBytes(bytes, filename) {
  const blob = new Blob([bytes], { type: "application/pdf" });
  downloadBlob(blob, filename.endsWith(".pdf") ? filename : `${filename}.pdf`);
}

export function fileBaseName(name) {
  return String(name || "document").replace(/\.[^/.]+$/, "").replace(/[^\w\-]+/g, "-").slice(0, 80) || "document";
}

/** Convert text safely for pdf-lib StandardFonts (prevents WinAnsi crashes on emojis/₹/smart quotes). */
export function safePdfText(str) {
  return String(str ?? "")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/•/g, "*")
    .replace(/₹/g, "Rs.")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");
}

/** Turn scary technical PDF errors into simple, kid-friendly plain English. */
export function friendlyError(err) {
  const msg = String(err?.message || err || "Something went wrong.");
  if (/password|encrypt/i.test(msg)) {
    return "This PDF is locked with a password. Unlock it first using the 'Remove Password' tool.";
  }
  if (/invalid pdf|failed to parse|no pdf header|corrupt/i.test(msg)) {
    return "That file doesn't look like a valid PDF (or it's damaged). Try our 'Repair PDF' tool.";
  }
  if (/cannot encode|winansi/i.test(msg)) {
    return "Some special symbols or emojis can't be printed in standard PDF fonts. Try using normal letters and numbers.";
  }
  return msg;
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const v = bytes / Math.pow(1024, i);
  return `${v < 10 && i > 0 ? v.toFixed(2) : v.toFixed(1)} ${units[i]}`;
}

/**
 * Parse human page ranges like "1-3, 5, 8-10" into sorted unique 0-based indices.
 * If preserveOrder is true, keeps user order (deduped only when dedupe=true).
 */
export function parsePageRanges(input, maxPages, { preserveOrder = false } = {}) {
  const clean = String(input || "").trim();
  if (!clean) return [];
  const out = [];
  const parts = clean.split(/[,;\s]+/).filter(Boolean);
  for (const part of parts) {
    const m = part.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!m) throw new Error(`Invalid page token: "${part}". Use formats like 1-3, 5, 8-10.`);
    let start = parseInt(m[1], 10);
    let end = m[2] ? parseInt(m[2], 10) : start;
    if (start < 1 || end < 1 || start > maxPages || end > maxPages) {
      throw new Error(`Page numbers must be between 1 and ${maxPages}.`);
    }
    const step = start <= end ? 1 : -1;
    for (let p = start; step > 0 ? p <= end : p >= end; p += step) {
      out.push(p - 1);
    }
  }
  if (preserveOrder) return out;
  return [...new Set(out)].sort((a, b) => a - b);
}

/** Parse comma-separated groups like "1-3, 4-5, 6" into array of 0-based index arrays. */
export function parseSplitGroups(input, maxPages) {
  const parts = String(input || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!parts.length) throw new Error("Enter at least one range, e.g. 1-3, 4-6.");
  return parts.map((p) => {
    const indices = parsePageRanges(p, maxPages, { preserveOrder: true });
    if (!indices.length) throw new Error(`Empty range: "${p}".`);
    return indices;
  });
}

/** Convert #RRGGBB hex string to pdf-lib rgb(r, g, b). */
export function hexToPdfRgb(hex) {
  const h = String(hex || "#000000").replace("#", "").padEnd(6, "0");
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  return rgb(Number.isFinite(r) ? r : 0, Number.isFinite(g) ? g : 0, Number.isFinite(b) ? b : 0);
}

/** Convert canvas to Blob via Promise. */
export function canvasToBlob(canvas, type = "image/jpeg", quality = 0.85) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not encode canvas image."))),
      type,
      quality
    );
  });
}

/** Escape HTML safely when rendering dynamic filenames or text. */
export function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Show a brief non-blocking toast notification. */
export function toast(message) {
  let host = document.getElementById("toast-container");
  if (!host) {
    host = document.createElement("div");
    host.id = "toast-container";
    host.className = "toast-container";
    document.body.appendChild(host);
  }
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = message;
  host.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transition = "opacity 0.25s";
    setTimeout(() => el.remove(), 260);
  }, 2600);
}

/** Build a reusable drag-and-drop file selector element. */
export function createDropzone({
  accept = "application/pdf,.pdf",
  multiple = false,
  title = "Drop PDF file here or click to browse",
  subtitle = "Processed 100% locally in your browser — never uploaded.",
  onFiles,
}) {
  const wrap = document.createElement("label");
  wrap.className = "dropzone";
  wrap.innerHTML = `
    <input type="file" accept="${esc(accept)}" ${multiple ? "multiple" : ""}>
    <div class="dropzone-icon" aria-hidden="true">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
        <polyline points="17 8 12 3 7 8"/>
        <line x1="12" y1="3" x2="12" y2="15"/>
      </svg>
    </div>
    <h3>${esc(title)}</h3>
    <p>${esc(subtitle)}</p>
  `;
  const input = wrap.querySelector("input");
  const handle = (list) => {
    const files = Array.from(list || []);
    if (files.length && onFiles) onFiles(files);
    input.value = "";
  };
  input.addEventListener("change", () => handle(input.files));
  wrap.addEventListener("dragover", (e) => {
    e.preventDefault();
    wrap.classList.add("dragover");
  });
  wrap.addEventListener("dragleave", () => wrap.classList.remove("dragover"));
  wrap.addEventListener("drop", (e) => {
    e.preventDefault();
    wrap.classList.remove("dragover");
    handle(e.dataTransfer.files);
  });
  return wrap;
}

/** Update or create a status banner inside a container. */
export function setStatus(container, message, kind = "info", actionEl = null) {
  let banner = container.querySelector(".status-banner");
  if (!message) {
    if (banner) banner.remove();
    return;
  }
  if (!banner) {
    banner = document.createElement("div");
    container.appendChild(banner);
  }
  banner.className = `status-banner ${kind}`;
  banner.innerHTML = `<span>${esc(message)}</span>`;
  if (actionEl) banner.appendChild(actionEl);
}

/** Create a clean download button element. */
export function makeDownloadBtn(label, onClick) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "btn btn-primary btn-sm";
  b.textContent = label;
  b.addEventListener("click", onClick);
  return b;
}

export const PAGE_SIZES = {
  A4: [595.28, 841.89],
  Letter: [612, 792],
  Legal: [612, 1008],
  A3: [841.89, 1190.55],
  A5: [419.53, 595.28],
};
