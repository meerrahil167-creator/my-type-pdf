import { StandardFonts } from "@cantoo/pdf-lib";
import {
  PDFDocument,
  PAGE_SIZES,
  createDropzone,
  downloadBlob,
  downloadPdfBytes,
  esc,
  fileBaseName,
  formatBytes,
  hexToPdfRgb,
  loadPdfJs,
  makeDownloadBtn,
  readFileBytes,
  rgb,
  setStatus,
  toast,
} from "../pdf-core.js";

/** Sanitize text to WinAnsi-safe ASCII/Latin-1 for pdf-lib StandardFonts. */
function safePdfText(str) {
  return String(str ?? "")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/•/g, "*")
    .replace(/₹/g, "Rs.")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");
}

/** Word-wrap text to fit maxWidth using a pdf-lib font. */
function wrapText(text, font, size, maxWidth) {
  const words = safePdfText(text).split(/\s+/).filter(Boolean);
  if (!words.length) return [""];
  const lines = [];
  let cur = "";
  for (const w of words) {
    const candidate = cur ? `${cur} ${w}` : w;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      cur = candidate;
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Lightweight safe Markdown -> HTML preview renderer. */
function mdToHtml(md) {
  const lines = String(md || "").replace(/\r\n/g, "\n").split("\n");
  let html = "";
  let inCode = false;
  let inList = false;
  const inline = (s) =>
    esc(s)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*]+)\*/g, "<em>$1</em>");

  for (const raw of lines) {
    if (raw.trim().startsWith("```")) {
      if (inList) { html += "</ul>"; inList = false; }
      html += inCode ? "</code></pre>" : "<pre style='background:var(--bg);padding:10px;border-radius:8px;overflow:auto'><code>";
      inCode = !inCode;
      continue;
    }
    if (inCode) { html += `${esc(raw)}\n`; continue; }
    if (!raw.trim()) {
      if (inList) { html += "</ul>"; inList = false; }
      continue;
    }
    if (/^---+$/.test(raw.trim())) {
      if (inList) { html += "</ul>"; inList = false; }
      html += "<hr style='border:none;border-top:1px solid var(--border);margin:14px 0'>";
    } else if (raw.startsWith("### ")) {
      if (inList) { html += "</ul>"; inList = false; }
      html += `<h3 style="margin:14px 0 6px">${inline(raw.slice(4))}</h3>`;
    } else if (raw.startsWith("## ")) {
      if (inList) { html += "</ul>"; inList = false; }
      html += `<h2 style="margin:18px 0 6px">${inline(raw.slice(3))}</h2>`;
    } else if (raw.startsWith("# ")) {
      if (inList) { html += "</ul>"; inList = false; }
      html += `<h1 style="margin:12px 0 8px;font-size:1.5rem">${inline(raw.slice(2))}</h1>`;
    } else if (raw.startsWith("> ")) {
      if (inList) { html += "</ul>"; inList = false; }
      html += `<blockquote style="border-left:3px solid var(--accent);padding-left:12px;margin:8px 0;color:var(--text-muted)">${inline(raw.slice(2))}</blockquote>`;
    } else if (/^[-*+]\s+/.test(raw)) {
      if (!inList) { html += "<ul style='margin:6px 0;padding-left:20px'>"; inList = true; }
      html += `<li>${inline(raw.replace(/^[-*+]\s+/, ""))}</li>`;
    } else {
      if (inList) { html += "</ul>"; inList = false; }
      html += `<p style="margin:6px 0">${inline(raw)}</p>`;
    }
  }
  if (inList) html += "</ul>";
  if (inCode) html += "</code></pre>";
  return html;
}

/* ─── MARKDOWN TO PDF ───────────────────────────────────────────────────── */
export function mountMarkdownToPdf(root) {
  const sample = `# Project Proposal\n\n**Prepared with My Type PDF** — 100% locally in your browser.\n\n## Key Highlights\n- Zero server uploads or watermarks\n- Crisp vector typography & automatic pagination\n- Supports headings, lists, quotes, rules & code blocks\n\n> Tip: Upload any \`.md\` file or edit right here to see the live preview.\n\n\`\`\`js\nconsole.log("Hello, PDF!");\n\`\`\`\n\n---\n\n### Next Steps\nReview the preview on the right and click **Export Markdown PDF**.`;

  const ui = document.createElement("div");
  ui.innerHTML = `
    <div class="options-grid">
      <div class="field"><label for="md-title">Output Filename</label><input id="md-title" class="input" value="markdown-document"></div>
      <div class="field"><label for="md-page">Page Size</label><select id="md-page" class="select"><option value="A4">A4</option><option value="Letter">US Letter</option></select></div>
      <div class="field"><label for="md-accent">Heading Accent Color</label><input id="md-accent" type="color" value="#1E293B" class="input" style="height:40px;padding:3px"></div>
    </div>
    <div class="compare-grid">
      <div class="compare-pane"><h4>Markdown Input</h4><textarea id="md-input" class="textarea" style="min-height:320px">${esc(sample)}</textarea></div>
      <div class="compare-pane"><h4>Live Preview</h4><div id="md-preview" style="min-height:320px;max-height:420px;overflow:auto;padding:12px;background:var(--bg-card);border-radius:8px;font-size:0.9rem"></div></div>
    </div>
    <div class="action-bar">
      <button type="button" class="btn btn-primary btn-lg" id="md-go">Export Markdown PDF</button>
      <label class="btn btn-secondary" style="cursor:pointer">Load .md File<input id="md-file" type="file" accept=".md,.markdown,.txt" style="display:none"></label>
    </div>
  `;
  const statusHost = document.createElement("div");
  const input = ui.querySelector("#md-input");
  const preview = ui.querySelector("#md-preview");
  const sync = () => { preview.innerHTML = mdToHtml(input.value); };
  input.addEventListener("input", sync);
  sync();

  ui.querySelector("#md-file").addEventListener("change", async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    input.value = await f.text();
    ui.querySelector("#md-title").value = fileBaseName(f.name);
    sync();
    toast(`Loaded ${f.name}`);
  });

  ui.querySelector("#md-go").addEventListener("click", async () => {
    const text = input.value;
    if (!text.trim()) return setStatus(statusHost, "Enter some Markdown first.", "error");
    setStatus(statusHost, "Typesetting Markdown PDF…", "working");
    try {
      const doc = await PDFDocument.create();
      const regular = await doc.embedFont(StandardFonts.Helvetica);
      const bold = await doc.embedFont(StandardFonts.HelveticaBold);
      const mono = await doc.embedFont(StandardFonts.Courier);
      const accent = hexToPdfRgb(ui.querySelector("#md-accent").value);
      const [pw, ph] = PAGE_SIZES[ui.querySelector("#md-page").value] || PAGE_SIZES.A4;
      const margin = 48;
      const maxW = pw - margin * 2;
      let page = doc.addPage([pw, ph]);
      let y = ph - margin;
      const ensureSpace = (need) => { if (y - need < margin) { page = doc.addPage([pw, ph]); y = ph - margin; } };

      let inCode = false;
      for (const raw of text.replace(/\r\n/g, "\n").split("\n")) {
        if (raw.trim().startsWith("```")) { inCode = !inCode; y -= 6; continue; }
        if (inCode) {
          ensureSpace(14);
          page.drawRectangle({ x: margin - 4, y: y - 3, width: maxW + 8, height: 14, color: rgb(0.95, 0.96, 0.98) });
          page.drawText(safePdfText(raw).slice(0, 95), { x: margin + 2, y, size: 9, font: mono, color: rgb(0.15, 0.18, 0.25) });
          y -= 14;
          continue;
        }
        const trimmed = raw.trim();
        if (!trimmed) { y -= 8; continue; }
        if (/^---+$/.test(trimmed)) {
          ensureSpace(12);
          page.drawLine({ start: { x: margin, y: y - 4 }, end: { x: pw - margin, y: y - 4 }, thickness: 0.7, color: rgb(0.8, 0.82, 0.86) });
          y -= 14;
          continue;
        }
        let font = regular, size = 10.5, color = rgb(0.14, 0.14, 0.16), xOff = 0, spaceAfter = 4;
        let lineText = trimmed.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\*([^*]+)\*/g, "$1").replace(/`([^`]+)`/g, "$1");
        if (trimmed.startsWith("# ")) { font = bold; size = 20; color = accent; lineText = lineText.slice(2); y -= 6; spaceAfter = 8; }
        else if (trimmed.startsWith("## ")) { font = bold; size = 14.5; color = accent; lineText = lineText.slice(3); y -= 6; spaceAfter = 5; }
        else if (trimmed.startsWith("### ")) { font = bold; size = 12; color = accent; lineText = lineText.slice(4); y -= 4; spaceAfter = 4; }
        else if (trimmed.startsWith("> ")) { font = regular; size = 10; color = rgb(0.36, 0.38, 0.42); xOff = 14; lineText = lineText.slice(2); }
        else if (/^[-*+]\s+/.test(trimmed)) { xOff = 14; lineText = `• ${lineText.replace(/^[-*+]\s+/, "")}`; }

        const lh = size * 1.45;
        const wrapped = wrapText(lineText, font, size, maxW - xOff);
        for (const ln of wrapped) {
          ensureSpace(lh);
          if (trimmed.startsWith("> ")) {
            page.drawLine({ start: { x: margin + 4, y: y - 2 }, end: { x: margin + 4, y: y + size }, thickness: 2.2, color: accent });
          }
          page.drawText(ln, { x: margin + xOff, y, size, font, color });
          y -= lh;
        }
        y -= spaceAfter;
      }

      const out = await doc.save();
      const name = `${fileBaseName(ui.querySelector("#md-title").value || "markdown")}.pdf`;
      downloadPdfBytes(out, name);
      setStatus(statusHost, `Exported ${doc.getPageCount()}-page PDF (${formatBytes(out.length)}).`, "success", makeDownloadBtn("Download Again", () => downloadPdfBytes(out, name)));
    } catch (err) {
      setStatus(statusHost, err.message, "error");
    }
  });

  root.append(ui, statusHost);
}

/* ─── HTML TO PDF ───────────────────────────────────────────────────────── */
export function mountHtmlToPdf(root) {
  const sample = `<h1>Monthly Summary</h1>\n<p>This HTML snippet is converted locally into a crisp PDF document inside your browser.</p>\n<h2>Highlights</h2>\n<ul>\n  <li>Zero uploads to external servers</li>\n  <li>Automatic word wrapping &amp; pagination</li>\n  <li>Upload any .html file or edit directly</li>\n</ul>`;

  const ui = document.createElement("div");
  ui.innerHTML = `
    <div class="options-grid">
      <div class="field"><label for="ht-title">Output Filename</label><input id="ht-title" class="input" value="html-document"></div>
      <div class="field"><label for="ht-page">Page Size</label><select id="ht-page" class="select"><option value="A4">A4</option><option value="Letter">US Letter</option></select></div>
    </div>
    <div class="compare-grid">
      <div class="compare-pane"><h4>HTML Source</h4><textarea id="ht-input" class="textarea" style="min-height:280px">${esc(sample)}</textarea></div>
      <div class="compare-pane"><h4>Sandboxed Preview</h4><iframe id="ht-frame" sandbox="" style="width:100%;height:280px;border:1px solid var(--border);border-radius:8px;background:#fff"></iframe></div>
    </div>
    <div class="action-bar">
      <button type="button" class="btn btn-primary btn-lg" id="ht-go">Convert HTML to PDF</button>
      <label class="btn btn-secondary" style="cursor:pointer">Load .html File<input id="ht-file" type="file" accept=".html,.htm" style="display:none"></label>
      <button type="button" class="btn btn-secondary" id="ht-print">Browser Print → PDF</button>
    </div>
  `;
  const statusHost = document.createElement("div");
  const input = ui.querySelector("#ht-input");
  const frame = ui.querySelector("#ht-frame");
  const sync = () => {
    frame.srcdoc = `<!doctype html><html><body style="font-family:system-ui,sans-serif;padding:18px;color:#111;line-height:1.5">${input.value}</body></html>`;
  };
  input.addEventListener("input", sync);
  sync();

  ui.querySelector("#ht-file").addEventListener("change", async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    input.value = await f.text();
    ui.querySelector("#ht-title").value = fileBaseName(f.name);
    sync();
  });

  ui.querySelector("#ht-print").addEventListener("click", () => {
    try {
      const w = window.open("", "_blank");
      if (!w) return toast("Popup blocked — use Convert HTML to PDF button instead.");
      w.document.write(input.value);
      w.document.close();
      setTimeout(() => w.print(), 250);
    } catch {
      toast("Print window unavailable — use Convert HTML to PDF.");
    }
  });

  ui.querySelector("#ht-go").addEventListener("click", async () => {
    setStatus(statusHost, "Parsing HTML & building PDF…", "working");
    try {
      const parsed = new DOMParser().parseFromString(input.value, "text/html");
      const doc = await PDFDocument.create();
      const regular = await doc.embedFont(StandardFonts.Helvetica);
      const bold = await doc.embedFont(StandardFonts.HelveticaBold);
      const [pw, ph] = PAGE_SIZES[ui.querySelector("#ht-page").value] || PAGE_SIZES.A4;
      const margin = 46;
      const maxW = pw - margin * 2;
      let page = doc.addPage([pw, ph]);
      let y = ph - margin;
      const ensure = (n) => { if (y - n < margin) { page = doc.addPage([pw, ph]); y = ph - margin; } };

      const walk = (node) => {
        if (node.nodeType === Node.TEXT_NODE) {
          const t = node.textContent.replace(/\s+/g, " ").trim();
          if (!t) return;
          for (const ln of wrapText(t, regular, 10.5, maxW)) {
            ensure(15); page.drawText(ln, { x: margin, y, size: 10.5, font: regular }); y -= 15;
          }
          return;
        }
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        const tag = node.tagName.toLowerCase();
        if (["script", "style", "head", "noscript"].includes(tag)) return;
        if (/^h[1-4]$/.test(tag)) {
          const sz = { h1: 20, h2: 15, h3: 12.5, h4: 11 }[tag];
          y -= 6;
          for (const ln of wrapText(node.textContent.trim(), bold, sz, maxW)) {
            ensure(sz * 1.45); page.drawText(ln, { x: margin, y, size: sz, font: bold, color: rgb(0.1, 0.12, 0.18) }); y -= sz * 1.45;
          }
          y -= 4;
        } else if (tag === "li") {
          for (const ln of wrapText(`• ${node.textContent.trim()}`, regular, 10.5, maxW - 14)) {
            ensure(15); page.drawText(ln, { x: margin + 12, y, size: 10.5, font: regular }); y -= 15;
          }
        } else if (tag === "p" || tag === "blockquote") {
          const off = tag === "blockquote" ? 14 : 0;
          for (const ln of wrapText(node.textContent.trim(), regular, 10.5, maxW - off)) {
            ensure(15); page.drawText(ln, { x: margin + off, y, size: 10.5, font: regular }); y -= 15;
          }
          y -= 6;
        } else if (tag === "hr") {
          ensure(12);
          page.drawLine({ start: { x: margin, y: y - 4 }, end: { x: pw - margin, y: y - 4 }, thickness: 0.7, color: rgb(0.8, 0.8, 0.84) });
          y -= 14;
        } else {
          node.childNodes.forEach(walk);
        }
      };
      walk(parsed.body);

      const out = await doc.save();
      const name = `${fileBaseName(ui.querySelector("#ht-title").value || "html")}.pdf`;
      downloadPdfBytes(out, name);
      setStatus(statusHost, `Converted HTML to ${doc.getPageCount()}-page PDF (${formatBytes(out.length)}).`, "success", makeDownloadBtn("Download Again", () => downloadPdfBytes(out, name)));
    } catch (err) {
      setStatus(statusHost, err.message, "error");
    }
  });

  root.append(ui, statusHost);
}

/* ─── CSV TO PDF TABLE ──────────────────────────────────────────────────── */
function parseCsvRows(text) {
  const firstLine = (text.split(/\r?\n/)[0] || "");
  const delim = firstLine.includes("\t") ? "\t" : firstLine.split(";").length > firstLine.split(",").length ? ";" : ",";
  const rows = [];
  let row = [], cell = "", inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') inQ = false;
      else cell += ch;
    } else {
      if (ch === '"') inQ = true;
      else if (ch === delim) { row.push(cell.trim()); cell = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        row.push(cell.trim());
        if (row.some((c) => c !== "")) rows.push(row);
        row = []; cell = "";
      } else cell += ch;
    }
  }
  if (cell !== "" || row.length) {
    row.push(cell.trim());
    if (row.some((c) => c !== "")) rows.push(row);
  }
  return rows;
}

export function mountCsvToPdf(root) {
  const sample = `Item,Category,Qty,Unit Price,Total\nDesign System,Services,1,$450,$450\nLanding Page,Development,1,$600,$600\nSEO Setup,Marketing,1,$250,$250\nHosting (Year),Infrastructure,1,$120,$120`;
  const ui = document.createElement("div");
  ui.innerHTML = `
    <div class="options-grid">
      <div class="field"><label for="cs-title">Table Title</label><input id="cs-title" class="input" value="Report Table"></div>
      <div class="field"><label for="cs-orient">Orientation</label><select id="cs-orient" class="select"><option value="landscape">Landscape (Best for wide tables)</option><option value="portrait">Portrait</option></select></div>
      <div class="field"><label for="cs-page">Page Size</label><select id="cs-page" class="select"><option value="A4">A4</option><option value="Letter">US Letter</option></select></div>
    </div>
    <div class="field" style="margin-top:8px"><label for="cs-input">Paste CSV Data (or upload .csv)</label><textarea id="cs-input" class="textarea">${esc(sample)}</textarea></div>
    <div class="action-bar">
      <button type="button" class="btn btn-primary btn-lg" id="cs-go">Export CSV Table PDF</button>
      <label class="btn btn-secondary" style="cursor:pointer">Load .csv File<input id="cs-file" type="file" accept=".csv,.tsv,text/csv" style="display:none"></label>
    </div>
    <div id="cs-preview" class="table-wrap" style="margin-top:16px"></div>
  `;
  const statusHost = document.createElement("div");
  const input = ui.querySelector("#cs-input");
  const prev = ui.querySelector("#cs-preview");

  function syncPrev() {
    const rows = parseCsvRows(input.value).slice(0, 8);
    if (!rows.length) { prev.innerHTML = ""; return; }
    prev.innerHTML = `<table class="cmp-table"><thead><tr>${rows[0].map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${rows.slice(1).map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  }
  input.addEventListener("input", syncPrev);
  syncPrev();

  ui.querySelector("#cs-file").addEventListener("change", async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    input.value = await f.text();
    ui.querySelector("#cs-title").value = fileBaseName(f.name);
    syncPrev();
  });

  ui.querySelector("#cs-go").addEventListener("click", async () => {
    const rows = parseCsvRows(input.value);
    if (rows.length < 1) return setStatus(statusHost, "Add valid CSV rows first.", "error");
    try {
      const doc = await PDFDocument.create();
      const regular = await doc.embedFont(StandardFonts.Helvetica);
      const bold = await doc.embedFont(StandardFonts.HelveticaBold);
      const [bw, bh] = PAGE_SIZES[ui.querySelector("#cs-page").value] || PAGE_SIZES.A4;
      const land = ui.querySelector("#cs-orient").value === "landscape";
      const pw = land ? bh : bw;
      const ph = land ? bw : bh;
      const margin = 32;
      const cols = Math.max(...rows.map((r) => r.length));
      const colW = (pw - margin * 2) / cols;
      const rowH = 20;
      const title = ui.querySelector("#cs-title").value.trim();

      let page = doc.addPage([pw, ph]);
      let y = ph - margin;
      if (title) { page.drawText(safePdfText(title), { x: margin, y, size: 15, font: bold }); y -= 26; }

      const drawHeader = () => {
        page.drawRectangle({ x: margin, y: y - rowH + 4, width: pw - margin * 2, height: rowH, color: rgb(0.11, 0.13, 0.19) });
        for (let c = 0; c < cols; c++) {
          const val = safePdfText(rows[0][c] || "").slice(0, Math.max(4, Math.floor(colW / 5.2)));
          page.drawText(val, { x: margin + c * colW + 5, y: y - 10, size: 8.5, font: bold, color: rgb(1, 1, 1) });
        }
        y -= rowH;
      };
      drawHeader();

      for (let r = 1; r < rows.length; r++) {
        if (y - rowH < margin) { page = doc.addPage([pw, ph]); y = ph - margin; drawHeader(); }
        if (r % 2 === 0) page.drawRectangle({ x: margin, y: y - rowH + 4, width: pw - margin * 2, height: rowH, color: rgb(0.96, 0.96, 0.98) });
        for (let c = 0; c < cols; c++) {
          const val = safePdfText(rows[r][c] || "").slice(0, Math.max(4, Math.floor(colW / 4.8)));
          page.drawText(val, { x: margin + c * colW + 5, y: y - 10, size: 8.5, font: regular, color: rgb(0.15, 0.16, 0.2) });
        }
        y -= rowH;
      }

      const out = await doc.save();
      const name = `${fileBaseName(title || "table")}.pdf`;
      downloadPdfBytes(out, name);
      setStatus(statusHost, `Exported ${rows.length - 1} data rows across ${doc.getPageCount()} page(s).`, "success", makeDownloadBtn("Download Again", () => downloadPdfBytes(out, name)));
    } catch (err) {
      setStatus(statusHost, err.message, "error");
    }
  });

  root.append(ui, statusHost);
}

/* ─── PDF TO CSV EXTRACTOR ──────────────────────────────────────────────── */
export function mountPdfToCsv(root) {
  let csvText = "";
  let outName = "table.csv";
  const wrap = document.createElement("div");
  wrap.style.display = "none";
  wrap.innerHTML = `
    <div id="p2c-stats" class="stats-grid"></div>
    <textarea id="p2c-out" class="textarea" style="min-height:220px" readonly></textarea>
    <div class="action-bar">
      <button type="button" class="btn btn-primary" id="p2c-dl">Download .csv</button>
      <button type="button" class="btn btn-secondary" id="p2c-copy">Copy CSV</button>
    </div>
  `;
  const statusHost = document.createElement("div");

  const dropzone = createDropzone({
    title: "Drop a PDF with tables or rows to extract as CSV",
    onFiles: async ([file]) => {
      setStatus(statusHost, "Detecting rows & columns locally…", "working");
      try {
        const jsDoc = await loadPdfJs(await readFileBytes(file));
        const allRows = [];
        for (let p = 1; p <= jsDoc.numPages; p++) {
          const page = await jsDoc.getPage(p);
          const tc = await page.getTextContent();
          const buckets = [];
          for (const it of tc.items) {
            if (!("str" in it) || !it.str.trim()) continue;
            const y = Math.round(it.transform[5] / 4) * 4;
            const x = it.transform[4];
            let b = buckets.find((row) => Math.abs(row.y - y) <= 4);
            if (!b) { b = { y, items: [] }; buckets.push(b); }
            b.items.push({ x, str: it.str.trim() });
          }
          buckets.sort((a, b) => b.y - a.y);
          for (const b of buckets) {
            b.items.sort((a, b) => a.x - b.x);
            allRows.push(b.items.map((i) => i.str));
          }
        }
        const csvEsc = (v) => `"${String(v).replace(/"/g, '""')}"`;
        csvText = allRows.map((r) => r.map(csvEsc).join(",")).join("\n");
        outName = `${fileBaseName(file.name)}.csv`;
        wrap.querySelector("#p2c-out").value = csvText;
        wrap.querySelector("#p2c-stats").innerHTML = `
          <div class="stat-box"><div class="stat-label">Pages</div><div class="stat-value">${jsDoc.numPages}</div></div>
          <div class="stat-box"><div class="stat-label">Rows Detected</div><div class="stat-value">${allRows.length}</div></div>
        `;
        wrap.style.display = "";
        setStatus(statusHost, `Extracted ${allRows.length} row(s) to CSV.`, "success");
      } catch (err) {
        setStatus(statusHost, err.message, "error");
      }
    },
  });

  wrap.querySelector("#p2c-dl").addEventListener("click", () => downloadBlob(new Blob([csvText], { type: "text/csv;charset=utf-8" }), outName));
  wrap.querySelector("#p2c-copy").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(csvText); toast("CSV copied!"); } catch { toast("Select and copy manually."); }
  });

  root.append(dropzone, wrap, statusHost);
}

/* ─── PDF TO HTML ───────────────────────────────────────────────────────── */
export function mountPdfToHtml(root) {
  let htmlDoc = "";
  let outName = "document.html";
  const wrap = document.createElement("div");
  wrap.style.display = "none";
  wrap.innerHTML = `
    <div class="action-bar" style="margin-top:0;border-top:none;padding-top:0">
      <button type="button" class="btn btn-primary" id="p2h-dl">Download .html</button>
      <button type="button" class="btn btn-secondary" id="p2h-copy">Copy HTML</button>
    </div>
    <iframe id="p2h-prev" sandbox="" style="width:100%;height:340px;border:1px solid var(--border);border-radius:10px;background:#fff"></iframe>
  `;
  const statusHost = document.createElement("div");

  const dropzone = createDropzone({
    title: "Drop a PDF to convert into a clean HTML page",
    onFiles: async ([file]) => {
      setStatus(statusHost, "Converting PDF to semantic HTML…", "working");
      try {
        const jsDoc = await loadPdfJs(await readFileBytes(file));
        const sections = [];
        for (let p = 1; p <= jsDoc.numPages; p++) {
          const page = await jsDoc.getPage(p);
          const tc = await page.getTextContent();
          const lines = [];
          let cur = "";
          for (const it of tc.items) {
            if (!("str" in it)) continue;
            cur += it.str + (it.hasEOL ? "" : " ");
            if (it.hasEOL && cur.trim()) { lines.push(cur.trim()); cur = ""; }
          }
          if (cur.trim()) lines.push(cur.trim());
          sections.push(`<section class="pdf-page"><h2>Page ${p}</h2>\n${lines.map((l) => `<p>${esc(l)}</p>`).join("\n")}\n</section>`);
        }
        const title = fileBaseName(file.name);
        htmlDoc = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>body{font-family:system-ui,-apple-system,sans-serif;max-width:820px;margin:32px auto;padding:0 20px;line-height:1.65;color:#18181b;background:#fafafa}.pdf-page{background:#fff;padding:28px;border:1px solid #e4e4e7;border-radius:12px;margin-bottom:24px}h2{font-size:1rem;color:#71717a;border-bottom:1px solid #e4e4e7;padding-bottom:8px}</style></head><body><h1>${esc(title)}</h1>${sections.join("\n")}</body></html>`;
        outName = `${title}.html`;
        wrap.querySelector("#p2h-prev").srcdoc = htmlDoc;
        wrap.style.display = "";
        setStatus(statusHost, `Converted ${jsDoc.numPages} page(s) to clean HTML.`, "success");
      } catch (err) {
        setStatus(statusHost, err.message, "error");
      }
    },
  });

  wrap.querySelector("#p2h-dl").addEventListener("click", () => downloadBlob(new Blob([htmlDoc], { type: "text/html;charset=utf-8" }), outName));
  wrap.querySelector("#p2h-copy").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(htmlDoc); toast("HTML copied!"); } catch {}
  });

  root.append(dropzone, wrap, statusHost);
}

/* ─── PDF TO AUDIO (TTS Reader) ─────────────────────────────────────────── */
export function mountPdfToAudio(root) {
  let pages = [];
  let currentPage = 0;
  let speaking = false;

  const ui = document.createElement("div");
  ui.style.display = "none";
  ui.innerHTML = `
    <div class="options-grid">
      <div class="field"><label for="tts-voice">Voice</label><select id="tts-voice" class="select"></select></div>
      <div class="field"><label for="tts-rate">Speed: <span id="tts-rate-v">1.0×</span></label><input id="tts-rate" type="range" min="0.6" max="2" step="0.1" value="1"></div>
      <div class="field"><label for="tts-page">Jump to Page</label><select id="tts-page" class="select"></select></div>
    </div>
    <div class="action-bar">
      <button type="button" class="btn btn-primary btn-lg" id="tts-play">▶ Read Aloud</button>
      <button type="button" class="btn btn-secondary" id="tts-pause">⏸ Pause / Resume</button>
      <button type="button" class="btn btn-secondary" id="tts-stop">■ Stop</button>
    </div>
    <textarea id="tts-text" class="textarea" style="min-height:220px;margin-top:14px" readonly></textarea>
  `;
  const statusHost = document.createElement("div");

  const voiceSel = ui.querySelector("#tts-voice");
  const rateEl = ui.querySelector("#tts-rate");
  const pageSel = ui.querySelector("#tts-page");
  const textBox = ui.querySelector("#tts-text");

  function loadVoices() {
    if (!("speechSynthesis" in window)) return;
    const vs = speechSynthesis.getVoices();
    voiceSel.innerHTML = vs.map((v, i) => `<option value="${i}">${esc(v.name)} (${esc(v.lang)})</option>`).join("") || `<option value="">Default Browser Voice</option>`;
  }
  loadVoices();
  if ("speechSynthesis" in window) speechSynthesis.onvoiceschanged = loadVoices;

  rateEl.addEventListener("input", () => { ui.querySelector("#tts-rate-v").textContent = `${Number(rateEl.value).toFixed(1)}×`; });

  function speakFrom(idx) {
    if (!("speechSynthesis" in window)) return setStatus(statusHost, "Speech synthesis is not supported in this browser.", "error");
    speechSynthesis.cancel();
    currentPage = idx;
    pageSel.value = String(idx);
    const txt = pages[idx] || "";
    textBox.value = txt;
    if (!txt.trim()) {
      if (idx + 1 < pages.length) return speakFrom(idx + 1);
      setStatus(statusHost, "Finished reading.", "success");
      return;
    }
    const u = new SpeechSynthesisUtterance(txt.slice(0, 12000));
    const vs = speechSynthesis.getVoices();
    if (vs[Number(voiceSel.value)]) u.voice = vs[Number(voiceSel.value)];
    u.rate = Number(rateEl.value) || 1;
    u.onend = () => {
      if (speaking && currentPage + 1 < pages.length) speakFrom(currentPage + 1);
      else { speaking = false; setStatus(statusHost, "Playback finished.", "info"); }
    };
    speaking = true;
    setStatus(statusHost, `Reading page ${idx + 1} of ${pages.length}…`, "working");
    speechSynthesis.speak(u);
  }

  pageSel.addEventListener("change", () => {
    const idx = Number(pageSel.value);
    currentPage = idx;
    textBox.value = pages[idx] || "";
    if (speaking) speakFrom(idx);
  });
  ui.querySelector("#tts-play").addEventListener("click", () => speakFrom(currentPage));
  ui.querySelector("#tts-pause").addEventListener("click", () => {
    if (!("speechSynthesis" in window)) return;
    if (speechSynthesis.paused) speechSynthesis.resume();
    else speechSynthesis.pause();
  });
  ui.querySelector("#tts-stop").addEventListener("click", () => {
    speaking = false;
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    setStatus(statusHost, "Stopped.", "info");
  });

  const dropzone = createDropzone({
    title: "Drop a PDF to listen aloud with browser text-to-speech",
    onFiles: async ([file]) => {
      setStatus(statusHost, "Preparing pages for reading…", "working");
      try {
        const jsDoc = await loadPdfJs(await readFileBytes(file));
        pages = [];
        for (let p = 1; p <= jsDoc.numPages; p++) {
          const page = await jsDoc.getPage(p);
          const tc = await page.getTextContent();
          pages.push(tc.items.map((i) => ("str" in i ? i.str : "")).join(" ").replace(/\s+/g, " ").trim());
        }
        pageSel.innerHTML = pages.map((_, i) => `<option value="${i}">Page ${i + 1}</option>`).join("");
        currentPage = 0;
        textBox.value = pages[0] || "";
        ui.style.display = "";
        setStatus(statusHost, `Loaded ${pages.length} page(s). Press Read Aloud to start.`, "success");
      } catch (err) {
        setStatus(statusHost, err.message, "error");
      }
    },
  });

  root.append(dropzone, ui, statusHost);
}
