import {
  PDFDocument,
  canvasToBlob,
  createDropzone,
  downloadPdfBytes,
  esc,
  fileBaseName,
  formatBytes,
  loadPdfJs,
  loadPdfLib,
  makeDownloadBtn,
  readFileBytes,
  renderPageToCanvas,
  setStatus,
} from "../pdf-core.js";

/** Re-encode every page as compressed JPEG inside a new PDF (used by Compress, Flatten visual, Repair fallback). */
export async function rasterizePdfToBytes(bytes, { scale = 1.25, quality = 0.72, filter = null } = {}, onProgress = null) {
  const jsDoc = await loadPdfJs(bytes);
  const out = await PDFDocument.create();
  for (let p = 1; p <= jsDoc.numPages; p++) {
    if (onProgress) onProgress(p, jsDoc.numPages);
    const { canvas, page } = await renderPageToCanvas(jsDoc, p, scale);
    const origViewport = page.getViewport({ scale: 1 });
    if (filter) {
      const ctx = canvas.getContext("2d");
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      filter(img.data);
      ctx.putImageData(img, 0, 0);
    }
    const blob = await canvasToBlob(canvas, "image/jpeg", quality);
    const jpgBytes = new Uint8Array(await blob.arrayBuffer());
    const embedded = await out.embedJpg(jpgBytes);
    const pdfPage = out.addPage([origViewport.width, origViewport.height]);
    pdfPage.drawImage(embedded, { x: 0, y: 0, width: origViewport.width, height: origViewport.height });
  }
  return out.save({ useObjectStreams: true });
}

/* ─── COMPRESS PDF ──────────────────────────────────────────────────────── */
export function mountCompressPdf(root) {
  let current = null;
  const controls = document.createElement("div");
  controls.style.display = "none";
  const statusHost = document.createElement("div");
  const stats = document.createElement("div");
  stats.className = "stats-grid";

  controls.innerHTML = `
    <div class="file-list"><div class="file-row"><div class="file-row-info"><div class="file-row-name" data-fname></div><div class="file-row-meta" data-fmeta></div></div></div></div>
    <div class="options-grid">
      <div class="field">
        <label for="cmp-level">Compression Preset</label>
        <select id="cmp-level" class="select">
          <option value="balanced">Balanced (Recommended — crisp & compact)</option>
          <option value="max">Max Shrink (Smaller file for strict upload limits)</option>
          <option value="light">Light Visual (High quality, moderate savings)</option>
          <option value="lossless">Lossless Structure Cleanup (keeps vector text)</option>
        </select>
      </div>
    </div>
    <div class="action-bar">
      <button type="button" class="btn btn-primary btn-lg" id="cmp-go">Compress PDF</button>
    </div>
  `;

  const dropzone = createDropzone({
    title: "Drop a PDF file to compress",
    onFiles: async ([file]) => {
      try {
        const bytes = await readFileBytes(file);
        const doc = await loadPdfLib(bytes);
        current = { name: file.name, bytes, size: file.size, pageCount: doc.getPageCount() };
        controls.querySelector("[data-fname]").textContent = file.name;
        controls.querySelector("[data-fmeta]").textContent = `${current.pageCount} pages · ${formatBytes(file.size)}`;
        stats.innerHTML = "";
        controls.style.display = "";
        setStatus(statusHost, "");
      } catch (err) {
        setStatus(statusHost, err.message, "error");
      }
    },
  });

  controls.querySelector("#cmp-go").addEventListener("click", async () => {
    if (!current) return;
    const btn = controls.querySelector("#cmp-go");
    btn.disabled = true;
    const level = controls.querySelector("#cmp-level").value;
    try {
      let outBytes;
      if (level === "lossless") {
        setStatus(statusHost, "Optimizing internal PDF object streams…", "working");
        const doc = await loadPdfLib(current.bytes);
        doc.setProducer("My Type PDF");
        outBytes = await doc.save({ useObjectStreams: true, addDefaultPage: false });
      } else {
        const presets = {
          light: { scale: 1.5, quality: 0.8 },
          balanced: { scale: 1.2, quality: 0.62 },
          max: { scale: 0.92, quality: 0.42 },
        };
        const cfg = presets[level] || presets.balanced;
        outBytes = await rasterizePdfToBytes(current.bytes, cfg, (p, total) => {
          setStatus(statusHost, `Compressing page ${p} of ${total}…`, "working");
        });
      }
      const saved = current.size - outBytes.length;
      const pct = current.size > 0 ? Math.round((saved / current.size) * 100) : 0;
      const name = `${fileBaseName(current.name)}-compressed.pdf`;
      stats.innerHTML = `
        <div class="stat-box"><div class="stat-label">Original</div><div class="stat-value">${formatBytes(current.size)}</div></div>
        <div class="stat-box"><div class="stat-label">Compressed</div><div class="stat-value">${formatBytes(outBytes.length)}</div></div>
        <div class="stat-box"><div class="stat-label">${saved >= 0 ? "Saved" : "Delta"}</div><div class="stat-value" style="color:${saved >= 0 ? "var(--success)" : "var(--warn)"}">${pct >= 0 ? `${pct}%` : `+${Math.abs(pct)}%`}</div></div>
      `;
      downloadPdfBytes(outBytes, name);
      setStatus(
        statusHost,
        saved > 0
          ? `Compressed by ${pct}% (${formatBytes(saved)} smaller).`
          : `Already compact — try Max Shrink for further reduction.`,
        "success",
        makeDownloadBtn("Download Again", () => downloadPdfBytes(outBytes, name))
      );
    } catch (err) {
      setStatus(statusHost, `Compression failed: ${err.message}`, "error");
    } finally {
      btn.disabled = false;
    }
  });

  root.append(dropzone, controls, stats, statusHost);
}

/* ─── PDF SIZE ANALYZER ─────────────────────────────────────────────────── */
export function mountSizeAnalyzer(root) {
  const report = document.createElement("div");
  const statusHost = document.createElement("div");

  const dropzone = createDropzone({
    title: "Drop a PDF to analyze its size & structure",
    subtitle: "Read-only inspection: dimensions, form fields, annotations & optimization tips.",
    onFiles: async ([file]) => {
      setStatus(statusHost, "Inspecting document structure…", "working");
      try {
        const bytes = await readFileBytes(file);
        const doc = await loadPdfLib(bytes);
        const pages = doc.getPages();
        const avgPerPage = bytes.length / Math.max(1, pages.length);
        const fields = doc.getForm().getFields().length;
        const sizeSet = new Set(pages.map((p) => `${Math.round(p.getSize().width)}×${Math.round(p.getSize().height)}`));
        const rawText = new TextDecoder("latin1").decode(bytes);
        const imageRefs = (rawText.match(/\/Subtype\s*\/Image/g) || []).length;
        const fontRefs = (rawText.match(/\/Type\s*\/Font/g) || []).length;
        const annotRefs = (rawText.match(/\/Type\s*\/Annot/g) || []).length;
        const tips = [];
        if (avgPerPage > 250 * 1024) tips.push("Average page weight is high (>250 KB/page) — try Compress PDF (Balanced).");
        if (imageRefs > 5) tips.push(`${imageRefs} embedded images detected — image-based compression will yield strong savings.`);
        if (fields > 0) tips.push(`${fields} interactive form field(s) found — Flatten PDF locks them before emailing.`);
        if (doc.getAuthor() || doc.getCreator() || doc.getProducer()) tips.push("Metadata tags are present — use Privacy & Metadata Scanner to review or strip them.");
        if (!tips.length) tips.push("This PDF looks lean and well-structured!");

        const rows = pages
          .slice(0, 40)
          .map((p, i) => {
            const { width, height } = p.getSize();
            const rot = p.getRotation().angle || 0;
            return `<tr><th>Page ${i + 1}</th><td>${Math.round(width)} × ${Math.round(height)} pt (${width > height ? "Landscape" : "Portrait"}${rot ? `, rot ${rot}°` : ""})</td></tr>`;
          })
          .join("");

        report.innerHTML = `
          <div class="stats-grid">
            <div class="stat-box"><div class="stat-label">File Size</div><div class="stat-value">${formatBytes(bytes.length)}</div></div>
            <div class="stat-box"><div class="stat-label">Pages</div><div class="stat-value">${pages.length}</div></div>
            <div class="stat-box"><div class="stat-label">Avg / Page</div><div class="stat-value">${formatBytes(avgPerPage)}</div></div>
            <div class="stat-box"><div class="stat-label">Images / Fonts</div><div class="stat-value">${imageRefs} / ${fontRefs}</div></div>
            <div class="stat-box"><div class="stat-label">Form Fields</div><div class="stat-value">${fields}</div></div>
            <div class="stat-box"><div class="stat-label">Annotations</div><div class="stat-value">${annotRefs}</div></div>
          </div>
          <div class="feature-card" style="margin:14px 0">
            <h3>Optimization Recommendations</h3>
            <ul style="margin:8px 0 0;padding-left:18px;color:var(--text-muted)">
              ${tips.map((t) => `<li style="margin:4px 0">${esc(t)}</li>`).join("")}
            </ul>
          </div>
          <div class="table-wrap">
            <table class="kv-table">
              <tbody>
                <tr><th>File Name</th><td>${esc(file.name)}</td></tr>
                <tr><th>Unique Page Sizes</th><td>${esc([...sizeSet].join(", "))} pt</td></tr>
                <tr><th>Title / Author</th><td>${esc(doc.getTitle() || "—")} / ${esc(doc.getAuthor() || "—")}</td></tr>
                <tr><th>Producer</th><td>${esc(doc.getProducer() || "—")}</td></tr>
                ${rows}
              </tbody>
            </table>
          </div>
        `;
        setStatus(statusHost, `Analysis complete for ${file.name}.`, "success");
      } catch (err) {
        setStatus(statusHost, `Could not inspect PDF: ${err.message}`, "error");
      }
    },
  });

  root.append(dropzone, statusHost, report);
}

/* ─── REPAIR PDF ────────────────────────────────────────────────────────── */
export function mountRepairPdf(root) {
  let current = null;
  const controls = document.createElement("div");
  controls.style.display = "none";
  const statusHost = document.createElement("div");

  controls.innerHTML = `
    <div class="file-list"><div class="file-row"><div class="file-row-info"><div class="file-row-name" data-fname></div><div class="file-row-meta" data-fmeta></div></div></div></div>
    <div class="options-grid">
      <div class="field">
        <label for="rep-mode">Recovery Strategy</label>
        <select id="rep-mode" class="select">
          <option value="rebuild">Structural Rebuild (preserves text & vectors)</option>
          <option value="raster">Safe Raster Recovery (for stubborn broken streams)</option>
        </select>
      </div>
    </div>
    <div class="action-bar">
      <button type="button" class="btn btn-primary btn-lg" id="rep-go">Repair & Download</button>
    </div>
  `;

  const dropzone = createDropzone({
    title: "Drop a damaged or warning-prone PDF to repair",
    onFiles: async ([file]) => {
      const bytes = await readFileBytes(file);
      current = { name: file.name, bytes };
      controls.querySelector("[data-fname]").textContent = file.name;
      controls.querySelector("[data-fmeta]").textContent = formatBytes(file.size);
      controls.style.display = "";
      setStatus(statusHost, "File staged. Click Repair & Download to rebuild.", "info");
    },
  });

  controls.querySelector("#rep-go").addEventListener("click", async () => {
    if (!current) return;
    const btn = controls.querySelector("#rep-go");
    btn.disabled = true;
    const mode = controls.querySelector("#rep-mode").value;
    setStatus(statusHost, "Attempting recovery…", "working");
    try {
      let outBytes;
      if (mode === "rebuild") {
        const src = await loadPdfLib(current.bytes, { ignoreEncryption: true });
        const fresh = await PDFDocument.create();
        const copied = await fresh.copyPages(src, src.getPageIndices());
        copied.forEach((p) => fresh.addPage(p));
        outBytes = await fresh.save({ useObjectStreams: false });
      } else {
        outBytes = await rasterizePdfToBytes(current.bytes, { scale: 1.5, quality: 0.85 }, (p, t) =>
          setStatus(statusHost, `Rebuilding page ${p} of ${t} via Safe Raster Recovery…`, "working")
        );
      }
      const name = `${fileBaseName(current.name)}-repaired.pdf`;
      downloadPdfBytes(outBytes, name);
      setStatus(
        statusHost,
        `Repaired PDF saved (${formatBytes(outBytes.length)}).`,
        "success",
        makeDownloadBtn("Download Again", () => downloadPdfBytes(outBytes, name))
      );
    } catch (err) {
      setStatus(statusHost, `Structural error (${err.message}). Try switching to Safe Raster Recovery.`, "error");
    } finally {
      btn.disabled = false;
    }
  });

  root.append(dropzone, controls, statusHost);
}

/* ─── INVERT PDF COLORS ─────────────────────────────────────────────────── */
export function mountInvertPdf(root) {
  let current = null;
  const controls = document.createElement("div");
  controls.style.display = "none";
  const statusHost = document.createElement("div");

  controls.innerHTML = `
    <div class="file-list"><div class="file-row"><div class="file-row-info"><div class="file-row-name" data-fname></div><div class="file-row-meta" data-fmeta></div></div></div></div>
    <div class="options-grid">
      <div class="field">
        <label for="inv-mode">Color Transform</label>
        <select id="inv-mode" class="select">
          <option value="invert">Full Invert (Classic Dark Mode)</option>
          <option value="softdark">Soft Dark Reading (Charcoal #18181B background)</option>
          <option value="sepia">Warm Sepia Paper</option>
          <option value="gray">Grayscale (Ink Saver)</option>
        </select>
      </div>
      <div class="field">
        <label for="inv-scale">Resolution Scale</label>
        <select id="inv-scale" class="select">
          <option value="1.2">Standard (1.2×)</option>
          <option value="1.6" selected>Sharp (1.6×)</option>
          <option value="2.0">High DPI (2.0×)</option>
        </select>
      </div>
    </div>
    <div class="action-bar">
      <button type="button" class="btn btn-primary btn-lg" id="inv-go">Transform & Download</button>
    </div>
  `;

  const filters = {
    invert: (d) => {
      for (let i = 0; i < d.length; i += 4) {
        d[i] = 255 - d[i];
        d[i + 1] = 255 - d[i + 1];
        d[i + 2] = 255 - d[i + 2];
      }
    },
    softdark: (d) => {
      for (let i = 0; i < d.length; i += 4) {
        d[i] = Math.round(24 + (255 - d[i]) * 0.86);
        d[i + 1] = Math.round(24 + (255 - d[i + 1]) * 0.86);
        d[i + 2] = Math.round(27 + (255 - d[i + 2]) * 0.84);
      }
    },
    sepia: (d) => {
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        d[i] = Math.min(255, Math.round(r * 0.393 + g * 0.769 + b * 0.189));
        d[i + 1] = Math.min(255, Math.round(r * 0.349 + g * 0.686 + b * 0.168));
        d[i + 2] = Math.min(255, Math.round(r * 0.272 + g * 0.534 + b * 0.131));
      }
    },
    gray: (d) => {
      for (let i = 0; i < d.length; i += 4) {
        const y = Math.round(d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114);
        d[i] = d[i + 1] = d[i + 2] = y;
      }
    },
  };

  const dropzone = createDropzone({
    title: "Drop a PDF to invert colors or apply Dark Mode",
    onFiles: async ([file]) => {
      try {
        const bytes = await readFileBytes(file);
        const doc = await loadPdfLib(bytes);
        current = { name: file.name, bytes, pageCount: doc.getPageCount() };
        controls.querySelector("[data-fname]").textContent = file.name;
        controls.querySelector("[data-fmeta]").textContent = `${current.pageCount} pages · ${formatBytes(file.size)}`;
        controls.style.display = "";
        setStatus(statusHost, "");
      } catch (err) {
        setStatus(statusHost, err.message, "error");
      }
    },
  });

  controls.querySelector("#inv-go").addEventListener("click", async () => {
    if (!current) return;
    const btn = controls.querySelector("#inv-go");
    btn.disabled = true;
    const mode = controls.querySelector("#inv-mode").value;
    const scale = parseFloat(controls.querySelector("#inv-scale").value) || 1.5;
    try {
      const outBytes = await rasterizePdfToBytes(
        current.bytes,
        { scale, quality: 0.82, filter: filters[mode] },
        (p, t) => setStatus(statusHost, `Styling page ${p} of ${t}…`, "working")
      );
      const name = `${fileBaseName(current.name)}-${mode}.pdf`;
      downloadPdfBytes(outBytes, name);
      setStatus(
        statusHost,
        `Exported ${name} (${formatBytes(outBytes.length)}).`,
        "success",
        makeDownloadBtn("Download Again", () => downloadPdfBytes(outBytes, name))
      );
    } catch (err) {
      setStatus(statusHost, err.message, "error");
    } finally {
      btn.disabled = false;
    }
  });

  root.append(dropzone, controls, statusHost);
}
