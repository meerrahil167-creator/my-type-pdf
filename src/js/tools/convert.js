import JSZip from "jszip";
import { StandardFonts } from "@cantoo/pdf-lib";
import {
  PDFDocument,
  PAGE_SIZES,
  canvasToBlob,
  createDropzone,
  downloadBlob,
  downloadPdfBytes,
  esc,
  fileBaseName,
  formatBytes,
  friendlyError,
  loadPdfJs,
  parsePageRanges,
  readFileBytes,
  renderPageToCanvas,
  safePdfText,
  setStatus,
  makeDownloadBtn,
  toast,
} from "../pdf-core.js";

/* ─── IMAGES TO PDF ─────────────────────────────────────────────────────── */
export function mountImagesToPdf(root) {
  const images = []; // { name, size, file }
  const list = document.createElement("div");
  list.className = "file-list";
  const controls = document.createElement("div");
  controls.style.display = "none";
  controls.innerHTML = `
    <div class="options-grid">
      <div class="field">
        <label for="im-page">Page Size</label>
        <select id="im-page" class="select">
          <option value="A4">A4 (Portrait/Auto)</option>
          <option value="Letter">US Letter</option>
          <option value="Fit">Fit exact image size</option>
        </select>
      </div>
      <div class="field">
        <label for="im-margin">Margin (pt)</label>
        <input id="im-margin" type="number" min="0" max="100" value="20" class="input">
      </div>
    </div>
    <div class="action-bar">
      <button type="button" class="btn btn-primary btn-lg" id="im-go">Create PDF from Images</button>
      <button type="button" class="btn btn-secondary" id="im-clear">Clear All</button>
    </div>
  `;
  const statusHost = document.createElement("div");

  function render() {
    list.innerHTML = "";
    controls.style.display = images.length ? "" : "none";
    images.forEach((im, idx) => {
      const row = document.createElement("div");
      row.className = "file-row";
      row.innerHTML = `
        <div class="file-row-info"><div class="file-row-name">${idx + 1}. ${esc(im.name)}</div><div class="file-row-meta">${formatBytes(im.size)}</div></div>
        <div class="file-row-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-u ${idx === 0 ? "disabled" : ""}>↑</button>
          <button type="button" class="btn btn-secondary btn-sm" data-d ${idx === images.length - 1 ? "disabled" : ""}>↓</button>
          <button type="button" class="btn btn-secondary btn-sm" data-x>✕</button>
        </div>
      `;
      row.querySelector("[data-u]").addEventListener("click", () => { [images[idx - 1], images[idx]] = [images[idx], images[idx - 1]]; render(); });
      row.querySelector("[data-d]").addEventListener("click", () => { [images[idx], images[idx + 1]] = [images[idx + 1], images[idx]]; render(); });
      row.querySelector("[data-x]").addEventListener("click", () => { images.splice(idx, 1); render(); });
      list.appendChild(row);
    });
  }

  async function fileToEmbeddable(doc, file) {
    const type = (file.type || "").toLowerCase();
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (type.includes("jpeg") || type.includes("jpg")) return doc.embedJpg(bytes);
    if (type.includes("png")) return doc.embedPng(bytes);
    // Fallback: decode WebP/GIF/BMP via ImageBitmap -> PNG/JPEG canvas
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext("2d").drawImage(bitmap, 0, 0);
    const jpgBlob = await canvasToBlob(canvas, "image/jpeg", 0.92);
    return doc.embedJpg(new Uint8Array(await jpgBlob.arrayBuffer()));
  }

  const dropzone = createDropzone({
    accept: "image/*",
    multiple: true,
    title: "Drop JPG, PNG, or WebP images",
    subtitle: "Reorder files before exporting into one clean multi-page PDF.",
    onFiles: (files) => {
      files.forEach((f) => images.push({ name: f.name, size: f.size, file: f }));
      render();
      setStatus(statusHost, `${images.length} image(s) queued.`, "info");
    },
  });

  controls.querySelector("#im-clear").addEventListener("click", () => { images.length = 0; render(); setStatus(statusHost, ""); });
  controls.querySelector("#im-go").addEventListener("click", async () => {
    if (!images.length) return;
    setStatus(statusHost, "Building PDF from images…", "working");
    try {
      const doc = await PDFDocument.create();
      const sizeKey = controls.querySelector("#im-page").value;
      const margin = Math.max(0, Number(controls.querySelector("#im-margin").value) || 0);
      for (const item of images) {
        const img = await fileToEmbeddable(doc, item.file);
        if (sizeKey === "Fit") {
          const page = doc.addPage([img.width + margin * 2, img.height + margin * 2]);
          page.drawImage(img, { x: margin, y: margin, width: img.width, height: img.height });
        } else {
          const [bw, bh] = PAGE_SIZES[sizeKey];
          const land = img.width > img.height;
          const pw = land ? bh : bw;
          const ph = land ? bw : bh;
          const availW = Math.max(10, pw - margin * 2);
          const availH = Math.max(10, ph - margin * 2);
          const s = Math.min(availW / img.width, availH / img.height);
          const dw = img.width * s;
          const dh = img.height * s;
          const page = doc.addPage([pw, ph]);
          page.drawImage(img, { x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh });
        }
      }
      const out = await doc.save();
      const name = `${fileBaseName(images[0].name)}-images.pdf`;
      downloadPdfBytes(out, name);
      setStatus(
        statusHost,
        `Created ${images.length}-page PDF (${formatBytes(out.length)}).`,
        "success",
        makeDownloadBtn("Download Again", () => downloadPdfBytes(out, name))
      );
    } catch (err) {
      setStatus(statusHost, err.message, "error");
    }
  });

  root.append(dropzone, list, controls, statusHost);
}

/* ─── PDF TO JPG / PNG / ZIP ────────────────────────────────────────────── */
export function mountPdfToImages(root) {
  let current = null;
  const controls = document.createElement("div");
  controls.style.display = "none";
  const statusHost = document.createElement("div");
  const previewGrid = document.createElement("div");
  previewGrid.className = "thumb-grid";

  controls.innerHTML = `
    <div class="file-list"><div class="file-row"><div class="file-row-info"><div class="file-row-name" data-fname></div><div class="file-row-meta" data-fmeta></div></div></div></div>
    <div class="options-grid">
      <div class="field">
        <label for="pi-fmt">Output Format</label>
        <select id="pi-fmt" class="select">
          <option value="image/jpeg">JPG (Compact photos & scans)</option>
          <option value="image/png">PNG (Sharp lossless slides & text)</option>
        </select>
      </div>
      <div class="field">
        <label for="pi-scale">Resolution Scale</label>
        <select id="pi-scale" class="select">
          <option value="1">1× (Fast / Web)</option>
          <option value="2" selected>2× (Sharp / Recommended)</option>
          <option value="3">3× (High DPI Print)</option>
        </select>
      </div>
      <div class="field">
        <label for="pi-pages">Pages (blank = all)</label>
        <input id="pi-pages" class="input" placeholder="e.g. 1-3, 5">
      </div>
    </div>
    <div class="action-bar">
      <button type="button" class="btn btn-primary btn-lg" id="pi-go">Convert & Download ZIP</button>
    </div>
  `;

  const dropzone = createDropzone({
    title: "Drop a PDF to export pages as JPG or PNG images",
    onFiles: async ([file]) => {
      try {
        const bytes = await readFileBytes(file);
        const jsDoc = await loadPdfJs(bytes);
        current = { name: file.name, jsDoc, pageCount: jsDoc.numPages };
        controls.querySelector("[data-fname]").textContent = file.name;
        controls.querySelector("[data-fmeta]").textContent = `${current.pageCount} pages · ${formatBytes(file.size)}`;
        controls.style.display = "";
        previewGrid.innerHTML = "";
        setStatus(statusHost, "");
      } catch (err) {
        setStatus(statusHost, friendlyError(err), "error");
      }
    },
  });

  const previewUrls = [];
  const clearPreviewUrls = () => { while (previewUrls.length) URL.revokeObjectURL(previewUrls.pop()); };

  controls.querySelector("#pi-go").addEventListener("click", async () => {
    if (!current) return;
    const btn = controls.querySelector("#pi-go");
    btn.disabled = true;
    const mime = controls.querySelector("#pi-fmt").value;
    const ext = mime === "image/png" ? "png" : "jpg";
    const scale = parseFloat(controls.querySelector("#pi-scale").value) || 2;
    const rangeVal = controls.querySelector("#pi-pages").value.trim();
    try {
      const idxs = rangeVal
        ? parsePageRanges(rangeVal, current.pageCount)
        : Array.from({ length: current.pageCount }, (_, i) => i);
      const zip = new JSZip();
      const base = fileBaseName(current.name);
      clearPreviewUrls();
      previewGrid.innerHTML = "";
      for (let i = 0; i < idxs.length; i++) {
        const pageNum = idxs[i] + 1;
        setStatus(statusHost, `Converting page ${pageNum} (${i + 1}/${idxs.length})…`, "working");
        const { canvas } = await renderPageToCanvas(current.jsDoc, pageNum, scale);
        const blob = await canvasToBlob(canvas, mime, 0.9);
        const filename = `${base}-page-${String(pageNum).padStart(3, "0")}.${ext}`;
        zip.file(filename, blob);

        const card = document.createElement("div");
        card.className = "thumb-card";
        const url = URL.createObjectURL(blob);
        previewUrls.push(url);
        card.innerHTML = `
          <div class="thumb-preview"><img src="${url}" alt="Page ${pageNum}"></div>
          <div class="thumb-footer"><span>Page ${pageNum}</span><span>${formatBytes(blob.size)}</span></div>
        `;
        card.addEventListener("click", () => downloadBlob(blob, filename));
        previewGrid.appendChild(card);
      }
      const zipBlob = await zip.generateAsync({ type: "blob" });
      const zipName = `${base}-${ext}.zip`;
      downloadBlob(zipBlob, zipName);
      setStatus(
        statusHost,
        `Converted ${idxs.length} page(s) to ${ext.toUpperCase()} (${formatBytes(zipBlob.size)}). Click any card for a single file.`,
        "success",
        makeDownloadBtn("Download ZIP Again", () => downloadBlob(zipBlob, zipName))
      );
    } catch (err) {
      setStatus(statusHost, err.message, "error");
    } finally {
      btn.disabled = false;
    }
  });

  root.append(dropzone, controls, statusHost, previewGrid);
}

/* ─── EXTRACT TEXT ──────────────────────────────────────────────────────── */
export function mountExtractText(root) {
  const outWrap = document.createElement("div");
  outWrap.style.display = "none";
  const statusHost = document.createElement("div");

  outWrap.innerHTML = `
    <div class="stats-grid" id="tx-stats"></div>
    <textarea id="tx-out" class="textarea" style="min-height:280px" readonly></textarea>
    <div class="action-bar">
      <button type="button" class="btn btn-primary" id="tx-copy">Copy All Text</button>
      <button type="button" class="btn btn-secondary" id="tx-dl">Download .txt</button>
    </div>
  `;
  let fileName = "extracted.txt";

  const dropzone = createDropzone({
    title: "Drop a PDF to extract all selectable text",
    onFiles: async ([file]) => {
      setStatus(statusHost, "Extracting text…", "working");
      try {
        const jsDoc = await loadPdfJs(await readFileBytes(file));
        const chunks = [];
        for (let p = 1; p <= jsDoc.numPages; p++) {
          const page = await jsDoc.getPage(p);
          const tc = await page.getTextContent();
          const line = tc.items.map((it) => ("str" in it ? it.str + (it.hasEOL ? "\n" : " ") : "")).join("").replace(/[ \t]+/g, " ").trim();
          chunks.push(`--- Page ${p} ---\n${line}`);
        }
        const full = chunks.join("\n\n");
        const words = full.trim() ? full.trim().split(/\s+/).length : 0;
        const mins = Math.max(1, Math.ceil(words / 220));
        outWrap.querySelector("#tx-stats").innerHTML = `
          <div class="stat-box"><div class="stat-label">Pages</div><div class="stat-value">${jsDoc.numPages}</div></div>
          <div class="stat-box"><div class="stat-label">Words</div><div class="stat-value">${words.toLocaleString()}</div></div>
          <div class="stat-box"><div class="stat-label">Characters</div><div class="stat-value">${full.length.toLocaleString()}</div></div>
          <div class="stat-box"><div class="stat-label">Read Time</div><div class="stat-value">~${mins} min</div></div>
        `;
        outWrap.querySelector("#tx-out").value = full;
        fileName = `${fileBaseName(file.name)}.txt`;
        outWrap.style.display = "";
        setStatus(statusHost, words < 10 ? "Very little selectable text found (this PDF may be scanned images)." : "Text extracted cleanly.", "success");
      } catch (err) {
        setStatus(statusHost, friendlyError(err), "error");
      }
    },
  });

  outWrap.querySelector("#tx-copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(outWrap.querySelector("#tx-out").value);
      toast("Copied text to clipboard!");
    } catch {
      outWrap.querySelector("#tx-out").select();
      toast("Selected text — press Ctrl+C / Cmd+C to copy.");
    }
  });
  outWrap.querySelector("#tx-dl").addEventListener("click", () => {
    downloadBlob(new Blob([outWrap.querySelector("#tx-out").value], { type: "text/plain;charset=utf-8" }), fileName);
  });

  root.append(dropzone, outWrap, statusHost);
}

/* ─── TXT TO PDF ────────────────────────────────────────────────────────── */
export function mountTxtToPdf(root) {
  const ui = document.createElement("div");
  ui.innerHTML = `
    <div class="options-grid">
      <div class="field"><label for="t2p-title">Document Title (optional)</label><input id="t2p-title" class="input" placeholder="Meeting Notes"></div>
      <div class="field">
        <label for="t2p-size">Page Size</label>
        <select id="t2p-size" class="select">
          <option value="A4">A4</option>
          <option value="Letter">US Letter</option>
        </select>
      </div>
      <div class="field">
        <label for="t2p-font">Font Style</label>
        <select id="t2p-font" class="select">
          <option value="Helvetica">Sans-Serif (Helvetica)</option>
          <option value="TimesRoman">Serif (Times)</option>
          <option value="Courier">Monospace (Courier)</option>
        </select>
      </div>
      <div class="field"><label for="t2p-fsize">Font Size (pt)</label><input id="t2p-fsize" type="number" min="8" max="20" value="11" class="input"></div>
    </div>
    <div class="field" style="margin-top:8px">
      <label for="t2p-body">Text Content (or load a .txt file below)</label>
      <textarea id="t2p-body" class="textarea" style="min-height:240px" placeholder="Paste or type your text here..."></textarea>
    </div>
    <div class="action-bar">
      <button type="button" class="btn btn-primary btn-lg" id="t2p-go">Generate PDF</button>
      <label class="btn btn-secondary" style="cursor:pointer">Load .txt File<input id="t2p-file" type="file" accept=".txt,.md,text/plain" style="display:none"></label>
    </div>
  `;
  const statusHost = document.createElement("div");

  ui.querySelector("#t2p-file").addEventListener("change", async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    ui.querySelector("#t2p-body").value = await f.text();
    if (!ui.querySelector("#t2p-title").value) ui.querySelector("#t2p-title").value = fileBaseName(f.name);
    toast(`Loaded ${f.name}`);
  });

  ui.querySelector("#t2p-go").addEventListener("click", async () => {
    const raw = ui.querySelector("#t2p-body").value;
    if (!raw.trim()) return setStatus(statusHost, "Enter some text first.", "error");
    try {
      const doc = await PDFDocument.create();
      const fontKey = ui.querySelector("#t2p-font").value;
      const font = await doc.embedFont(StandardFonts[fontKey]);
      const boldFont = await doc.embedFont(StandardFonts.HelveticaBold);
      const fontSize = Math.max(8, Math.min(20, Number(ui.querySelector("#t2p-fsize").value) || 11));
      const [pw, ph] = PAGE_SIZES[ui.querySelector("#t2p-size").value] || PAGE_SIZES.A4;
      const margin = 48;
      const maxWidth = pw - margin * 2;
      const lineHeight = fontSize * 1.48;
      const title = ui.querySelector("#t2p-title").value.trim();

      let page = doc.addPage([pw, ph]);
      let y = ph - margin;
      if (title) {
        page.drawText(title, { x: margin, y, size: fontSize + 7, font: boldFont });
        y -= (fontSize + 7) * 1.65;
      }

      const wrapLine = (text) => {
        const safe = safePdfText(text);
        const words = safe.split(/\s+/);
        const lines = [];
        let cur = "";
        for (const w of words) {
          const test = cur ? `${cur} ${w}` : w;
          if (font.widthOfTextAtSize(test, fontSize) <= maxWidth) cur = test;
          else {
            if (cur) lines.push(cur);
            cur = w;
          }
        }
        if (cur) lines.push(cur);
        return lines;
      };

      for (const para of raw.split(/\r?\n/)) {
        if (!para.trim()) {
          y -= lineHeight * 0.7;
          if (y < margin) { page = doc.addPage([pw, ph]); y = ph - margin; }
          continue;
        }
        for (const ln of wrapLine(para)) {
          if (y < margin) { page = doc.addPage([pw, ph]); y = ph - margin; }
          page.drawText(ln, { x: margin, y, size: fontSize, font });
          y -= lineHeight;
        }
      }

      const out = await doc.save();
      const name = `${fileBaseName(title || "notes")}.pdf`;
      downloadPdfBytes(out, name);
      setStatus(
        statusHost,
        `Generated ${doc.getPageCount()}-page PDF (${formatBytes(out.length)}).`,
        "success",
        makeDownloadBtn("Download Again", () => downloadPdfBytes(out, name))
      );
    } catch (err) {
      setStatus(statusHost, err.message, "error");
    }
  });

  root.append(ui, statusHost);
}
