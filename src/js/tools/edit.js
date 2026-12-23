import { StandardFonts, degrees } from "@cantoo/pdf-lib";
import {
  canvasToBlob,
  createDropzone,
  downloadPdfBytes,
  fileBaseName,
  formatBytes,
  friendlyError,
  hexToPdfRgb,
  loadPdfJs,
  loadPdfLib,
  makeDownloadBtn,
  parsePageRanges,
  readFileBytes,
  renderPageToCanvas,
  safePdfText,
  setStatus,
  toast,
} from "../pdf-core.js";
import { rasterizePdfToBytes } from "./optimize.js";

/* ─── WATERMARK PDF ─────────────────────────────────────────────────────── */
export function mountWatermarkPdf(root) {
  let current = null;
  const controls = document.createElement("div");
  controls.style.display = "none";
  const statusHost = document.createElement("div");

  controls.innerHTML = `
    <div class="file-list"><div class="file-row"><div class="file-row-info"><div class="file-row-name" data-fname></div><div class="file-row-meta" data-fmeta></div></div></div></div>
    <div class="options-grid">
      <div class="field"><label for="wm-text">Watermark Text</label><input id="wm-text" class="input" value="CONFIDENTIAL"></div>
      <div class="field">
        <label for="wm-layout">Layout</label>
        <select id="wm-layout" class="select">
          <option value="center">Centered Single Stamp</option>
          <option value="tile">Tiled Repeating Grid</option>
        </select>
      </div>
      <div class="field"><label for="wm-size">Font Size (pt)</label><input id="wm-size" type="number" min="10" max="140" value="48" class="input"></div>
      <div class="field"><label for="wm-angle">Rotation Angle (°)</label><input id="wm-angle" type="number" min="-90" max="90" value="45" class="input"></div>
      <div class="field"><label for="wm-opacity">Opacity (0.05 – 1.0)</label><input id="wm-opacity" type="number" step="0.05" min="0.05" max="1" value="0.22" class="input"></div>
      <div class="field"><label for="wm-color">Color</label><input id="wm-color" type="color" value="#DC2626" class="input" style="height:40px;padding:3px"></div>
      <div class="field"><label for="wm-pages">Pages (blank = all)</label><input id="wm-pages" class="input" placeholder="e.g. 1-3, 5"></div>
    </div>
    <div class="action-bar">
      <button type="button" class="btn btn-primary btn-lg" id="wm-go">Apply Watermark & Download</button>
    </div>
  `;

  const dropzone = createDropzone({
    title: "Drop a PDF to stamp a watermark",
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

  controls.querySelector("#wm-go").addEventListener("click", async () => {
    if (!current) return;
    const text = safePdfText(controls.querySelector("#wm-text").value.trim());
    if (!text.trim()) return setStatus(statusHost, "Please type watermark text first.", "error");
    setStatus(statusHost, "Applying watermark…", "working");
    try {
      const doc = await loadPdfLib(current.bytes);
      const font = await doc.embedFont(StandardFonts.HelveticaBold);
      const size = Math.max(8, Number(controls.querySelector("#wm-size").value) || 48);
      const angle = Number(controls.querySelector("#wm-angle").value) || 0;
      const rad = (angle * Math.PI) / 180;
      const opacity = Math.min(1, Math.max(0.05, Number(controls.querySelector("#wm-opacity").value) || 0.22));
      const color = hexToPdfRgb(controls.querySelector("#wm-color").value);
      const layout = controls.querySelector("#wm-layout").value;
      const rangeVal = controls.querySelector("#wm-pages").value.trim();
      const target = rangeVal ? parsePageRanges(rangeVal, doc.getPageCount()) : doc.getPageIndices();

      for (const idx of target) {
        const page = doc.getPage(idx);
        const { width, height } = page.getSize();
        const tw = font.widthOfTextAtSize(text, size);
        if (layout === "tile") {
          const stepX = Math.max(tw + 60, 200);
          const stepY = Math.max(size * 3.2, 160);
          for (let y = 40; y < height + 80; y += stepY) {
            for (let x = -40; x < width + 40; x += stepX) {
              page.drawText(text, { x, y, size: size * 0.62, font, color, opacity, rotate: degrees(angle) });
            }
          }
        } else {
          const cx = width / 2 - (tw / 2) * Math.cos(rad) + (size / 3) * Math.sin(rad);
          const cy = height / 2 - (tw / 2) * Math.sin(rad) - (size / 3) * Math.cos(rad);
          page.drawText(text, { x: cx, y: cy, size, font, color, opacity, rotate: degrees(angle) });
        }
      }
      const out = await doc.save();
      const name = `${fileBaseName(current.name)}-watermarked.pdf`;
      downloadPdfBytes(out, name);
      setStatus(
        statusHost,
        `Done! Stamped watermark on ${target.length} page(s).`,
        "success",
        makeDownloadBtn("Download Again", () => downloadPdfBytes(out, name))
      );
    } catch (err) {
      setStatus(statusHost, friendlyError(err), "error");
    }
  });

  root.append(dropzone, controls, statusHost);
}

/* ─── PAGE NUMBERS ──────────────────────────────────────────────────────── */
export function mountPageNumbers(root) {
  let current = null;
  const controls = document.createElement("div");
  controls.style.display = "none";
  const statusHost = document.createElement("div");

  controls.innerHTML = `
    <div class="file-list"><div class="file-row"><div class="file-row-info"><div class="file-row-name" data-fname></div><div class="file-row-meta" data-fmeta></div></div></div></div>
    <div class="options-grid">
      <div class="field">
        <label for="pn-pos">Position</label>
        <select id="pn-pos" class="select">
          <option value="bottom-center">Bottom Center</option>
          <option value="bottom-right">Bottom Right</option>
          <option value="bottom-left">Bottom Left</option>
          <option value="top-center">Top Center</option>
          <option value="top-right">Top Right</option>
          <option value="top-left">Top Left</option>
        </select>
      </div>
      <div class="field">
        <label for="pn-fmt">Format Template</label>
        <select id="pn-fmt" class="select">
          <option value="{n}">1, 2, 3</option>
          <option value="Page {n} of {total}">Page 1 of N</option>
          <option value="{n} / {total}">1 / N</option>
          <option value="- {n} -">- 1 -</option>
        </select>
      </div>
      <div class="field"><label for="pn-start">Starting Number</label><input id="pn-start" type="number" min="1" value="1" class="input"></div>
      <div class="field"><label for="pn-size">Font Size (pt)</label><input id="pn-size" type="number" min="7" max="24" value="10" class="input"></div>
      <div class="field"><label for="pn-color">Color</label><input id="pn-color" type="color" value="#334155" class="input" style="height:40px;padding:3px"></div>
      <div class="field" style="justify-content:flex-end">
        <label class="checkbox-row"><input id="pn-skip" type="checkbox"> Skip cover page (page 1)</label>
      </div>
    </div>
    <div class="action-bar">
      <button type="button" class="btn btn-primary btn-lg" id="pn-go">Add Page Numbers</button>
    </div>
  `;

  const dropzone = createDropzone({
    title: "Drop a PDF to add page numbers",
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

  controls.querySelector("#pn-go").addEventListener("click", async () => {
    if (!current) return;
    setStatus(statusHost, "Adding page numbers…", "working");
    try {
      const doc = await loadPdfLib(current.bytes);
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const pos = controls.querySelector("#pn-pos").value;
      const fmt = controls.querySelector("#pn-fmt").value;
      const start = Math.max(1, parseInt(controls.querySelector("#pn-start").value, 10) || 1);
      const size = Math.max(6, Number(controls.querySelector("#pn-size").value) || 10);
      const color = hexToPdfRgb(controls.querySelector("#pn-color").value);
      const skipFirst = controls.querySelector("#pn-skip").checked;
      const pages = doc.getPages();
      const total = pages.length;
      const margin = 28;

      pages.forEach((page, i) => {
        if (skipFirst && i === 0) return;
        const n = start + (skipFirst ? i - 1 : i);
        const label = fmt.replace("{n}", String(n)).replace("{total}", String(skipFirst ? total - 1 : total));
        const tw = font.widthOfTextAtSize(label, size);
        const { width, height } = page.getSize();
        const x = pos.endsWith("left") ? margin : pos.endsWith("right") ? width - margin - tw : (width - tw) / 2;
        const y = pos.startsWith("top") ? height - margin : margin - 4;
        page.drawText(label, { x, y, size, font, color });
      });

      const out = await doc.save();
      const name = `${fileBaseName(current.name)}-numbered.pdf`;
      downloadPdfBytes(out, name);
      setStatus(
        statusHost,
        `Numbered ${skipFirst ? Math.max(0, total - 1) : total} page(s).`,
        "success",
        makeDownloadBtn("Download Again", () => downloadPdfBytes(out, name))
      );
    } catch (err) {
      setStatus(statusHost, err.message, "error");
    }
  });

  root.append(dropzone, controls, statusHost);
}

/* ─── HEADERS & FOOTERS ─────────────────────────────────────────────────── */
export function mountHeadersFooters(root) {
  let current = null;
  const controls = document.createElement("div");
  controls.style.display = "none";
  const statusHost = document.createElement("div");

  controls.innerHTML = `
    <div class="file-list"><div class="file-row"><div class="file-row-info"><div class="file-row-name" data-fname></div><div class="file-row-meta" data-fmeta></div></div></div></div>
    <p style="font-size:0.84rem;color:var(--text-muted);margin:0 0 12px">Dynamic tags: <code>{page}</code>, <code>{total}</code>, <code>{date}</code></p>
    <div class="options-grid">
      <div class="field"><label>Header Left</label><input id="hf-hl" class="input" placeholder="Company Name"></div>
      <div class="field"><label>Header Center</label><input id="hf-hc" class="input" placeholder="Document Title"></div>
      <div class="field"><label>Header Right</label><input id="hf-hr" class="input" placeholder="{date}"></div>
      <div class="field"><label>Footer Left</label><input id="hf-fl" class="input" placeholder="Confidential"></div>
      <div class="field"><label>Footer Center</label><input id="hf-fc" class="input" value="Page {page} of {total}"></div>
      <div class="field"><label>Footer Right</label><input id="hf-fr" class="input" placeholder=""></div>
      <div class="field"><label>Font Size (pt)</label><input id="hf-size" type="number" min="7" max="18" value="9" class="input"></div>
      <div class="field"><label>Text Color</label><input id="hf-color" type="color" value="#475569" class="input" style="height:40px;padding:3px"></div>
    </div>
    <div class="action-bar">
      <button type="button" class="btn btn-primary btn-lg" id="hf-go">Apply Headers & Footers</button>
    </div>
  `;

  const dropzone = createDropzone({
    title: "Drop a PDF to add headers & footers",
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

  controls.querySelector("#hf-go").addEventListener("click", async () => {
    if (!current) return;
    setStatus(statusHost, "Stamping headers & footers…", "working");
    try {
      const doc = await loadPdfLib(current.bytes);
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const size = Math.max(6, Number(controls.querySelector("#hf-size").value) || 9);
      const color = hexToPdfRgb(controls.querySelector("#hf-color").value);
      const dateStr = new Date().toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
      const pages = doc.getPages();
      const total = pages.length;
      const slots = {
        hl: controls.querySelector("#hf-hl").value,
        hc: controls.querySelector("#hf-hc").value,
        hr: controls.querySelector("#hf-hr").value,
        fl: controls.querySelector("#hf-fl").value,
        fc: controls.querySelector("#hf-fc").value,
        fr: controls.querySelector("#hf-fr").value,
      };
      const fmt = (s, i) => safePdfText(s.replaceAll("{page}", String(i + 1)).replaceAll("{total}", String(total)).replaceAll("{date}", dateStr));
      const margin = 28;

      pages.forEach((p, i) => {
        const { width, height } = p.getSize();
        const draw = (txt, align, isTop) => {
          if (!txt) return;
          const t = fmt(txt, i);
          const tw = font.widthOfTextAtSize(t, size);
          const x = align === "l" ? margin : align === "r" ? width - margin - tw : (width - tw) / 2;
          const y = isTop ? height - 22 : 16;
          p.drawText(t, { x, y, size, font, color });
        };
        draw(slots.hl, "l", true);
        draw(slots.hc, "c", true);
        draw(slots.hr, "r", true);
        draw(slots.fl, "l", false);
        draw(slots.fc, "c", false);
        draw(slots.fr, "r", false);
      });

      const out = await doc.save();
      const name = `${fileBaseName(current.name)}-formatted.pdf`;
      downloadPdfBytes(out, name);
      setStatus(
        statusHost,
        `Applied headers & footers across ${total} page(s).`,
        "success",
        makeDownloadBtn("Download Again", () => downloadPdfBytes(out, name))
      );
    } catch (err) {
      setStatus(statusHost, err.message, "error");
    }
  });

  root.append(dropzone, controls, statusHost);
}

/* ─── FLATTEN PDF ───────────────────────────────────────────────────────── */
export function mountFlattenPdf(root) {
  let current = null;
  const controls = document.createElement("div");
  controls.style.display = "none";
  const statusHost = document.createElement("div");

  controls.innerHTML = `
    <div class="file-list"><div class="file-row"><div class="file-row-info"><div class="file-row-name" data-fname></div><div class="file-row-meta" data-fmeta></div></div></div></div>
    <div class="options-grid">
      <div class="field">
        <label for="fl-mode">Flatten Mode</label>
        <select id="fl-mode" class="select">
          <option value="form">Form Flatten (locks fillable inputs, preserves sharp text)</option>
          <option value="visual">Full Visual Flatten (bakes every layer into flat page images)</option>
        </select>
      </div>
    </div>
    <div class="action-bar">
      <button type="button" class="btn btn-primary btn-lg" id="fl-go">Flatten & Download</button>
    </div>
  `;

  const dropzone = createDropzone({
    title: "Drop a fillable or annotated PDF to flatten",
    onFiles: async ([file]) => {
      try {
        const bytes = await readFileBytes(file);
        const doc = await loadPdfLib(bytes);
        const fields = doc.getForm().getFields().length;
        current = { name: file.name, bytes, pageCount: doc.getPageCount(), fields };
        controls.querySelector("[data-fname]").textContent = file.name;
        controls.querySelector("[data-fmeta]").textContent = `${current.pageCount} pages · ${fields} form field(s) · ${formatBytes(file.size)}`;
        controls.style.display = "";
        setStatus(statusHost, "");
      } catch (err) {
        setStatus(statusHost, err.message, "error");
      }
    },
  });

  controls.querySelector("#fl-go").addEventListener("click", async () => {
    if (!current) return;
    const btn = controls.querySelector("#fl-go");
    btn.disabled = true;
    try {
      let outBytes;
      if (controls.querySelector("#fl-mode").value === "form") {
        setStatus(statusHost, "Flattening form fields…", "working");
        const doc = await loadPdfLib(current.bytes);
        doc.getForm().flatten();
        outBytes = await doc.save();
      } else {
        outBytes = await rasterizePdfToBytes(current.bytes, { scale: 1.5, quality: 0.85 }, (p, t) =>
          setStatus(statusHost, `Flattening page ${p} of ${t}…`, "working")
        );
      }
      const name = `${fileBaseName(current.name)}-flattened.pdf`;
      downloadPdfBytes(outBytes, name);
      setStatus(
        statusHost,
        `Flattened PDF saved (${formatBytes(outBytes.length)}).`,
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

/* ─── EDIT, ANNOTATE & SIGN PDF ─────────────────────────────────────────── */
export function mountEditPdf(root) {
  let current = null;
  let jsDoc = null;
  let pageNum = 1;
  let tool = "draw"; // draw | text | highlight | whiteout | rect
  const editsByPage = new Map(); // pageNum -> Array of actions in normalized [0..1] coords

  const editorWrap = document.createElement("div");
  editorWrap.style.display = "none";
  const statusHost = document.createElement("div");

  editorWrap.innerHTML = `
    <div class="editor-toolbar">
      <button type="button" class="btn btn-sm btn-primary" data-tool="draw">✎ Sign / Draw</button>
      <button type="button" class="btn btn-sm btn-secondary" data-tool="text">T Add Text</button>
      <button type="button" class="btn btn-sm btn-secondary" data-tool="highlight">█ Highlight</button>
      <button type="button" class="btn btn-sm btn-secondary" data-tool="whiteout">□ Whiteout</button>
      <button type="button" class="btn btn-sm btn-secondary" data-tool="rect">▢ Box</button>
      <input type="color" id="ed-color" value="#111827" title="Ink color" style="width:34px;height:32px;border:1px solid var(--border);border-radius:6px;background:none;cursor:pointer">
      <input type="text" id="ed-text" class="input" placeholder="Text to stamp…" value="Approved" style="width:150px;padding:5px 9px;font-size:0.84rem">
      <select id="ed-size" class="select" style="width:82px;padding:5px 8px;font-size:0.84rem">
        <option value="2">Fine</option>
        <option value="4" selected>Med</option>
        <option value="7">Bold</option>
      </select>
      <button type="button" class="btn btn-sm btn-secondary" id="ed-undo">Undo</button>
      <button type="button" class="btn btn-sm btn-secondary" id="ed-clear">Clear Page</button>
    </div>
    <div class="editor-toolbar" style="justify-content:space-between">
      <div style="display:flex;gap:8px;align-items:center">
        <button type="button" class="btn btn-sm btn-secondary" id="ed-prev">← Prev</button>
        <span id="ed-page-label" style="font-size:0.88rem;font-weight:700">Page 1 / 1</span>
        <button type="button" class="btn btn-sm btn-secondary" id="ed-next">Next →</button>
      </div>
      <button type="button" class="btn btn-primary" id="ed-save">Export Edited PDF</button>
    </div>
    <div class="canvas-stage">
      <div class="canvas-stack">
        <canvas id="ed-base"></canvas>
        <canvas id="ed-overlay" class="overlay"></canvas>
      </div>
    </div>
  `;

  const baseCanvas = editorWrap.querySelector("#ed-base");
  const ovCanvas = editorWrap.querySelector("#ed-overlay");
  const ovCtx = ovCanvas.getContext("2d");
  const colorEl = editorWrap.querySelector("#ed-color");
  const textEl = editorWrap.querySelector("#ed-text");
  const sizeEl = editorWrap.querySelector("#ed-size");
  const pageLabel = editorWrap.querySelector("#ed-page-label");

  editorWrap.querySelectorAll("[data-tool]").forEach((btn) => {
    btn.addEventListener("click", () => {
      tool = btn.dataset.tool;
      editorWrap.querySelectorAll("[data-tool]").forEach((b) => {
        b.classList.toggle("btn-primary", b === btn);
        b.classList.toggle("btn-secondary", b !== btn);
      });
    });
  });

  function drawActions(ctx, w, h, list) {
    for (const a of list || []) {
      ctx.save();
      if (a.type === "draw") {
        ctx.strokeStyle = a.color;
        ctx.lineWidth = a.size * (w / 700);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        a.points.forEach(([px, py], idx) => {
          if (idx === 0) ctx.moveTo(px * w, py * h);
          else ctx.lineTo(px * w, py * h);
        });
        ctx.stroke();
      } else if (a.type === "text") {
        const fs = Math.max(12, a.size * 5 * (w / 700));
        ctx.font = `600 ${fs}px system-ui, sans-serif`;
        ctx.fillStyle = a.color;
        ctx.fillText(a.text, a.x * w, a.y * h);
      } else if (a.type === "highlight") {
        ctx.fillStyle = "rgba(250, 204, 21, 0.38)";
        ctx.fillRect(a.x * w, a.y * h, a.w * w, a.h * h);
      } else if (a.type === "whiteout") {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(a.x * w, a.y * h, a.w * w, a.h * h);
      } else if (a.type === "rect") {
        ctx.strokeStyle = a.color;
        ctx.lineWidth = Math.max(2, a.size * 0.7 * (w / 700));
        ctx.strokeRect(a.x * w, a.y * h, a.w * w, a.h * h);
      }
      ctx.restore();
    }
  }

  function redrawOverlay(preview = null) {
    ovCtx.clearRect(0, 0, ovCanvas.width, ovCanvas.height);
    const list = editsByPage.get(pageNum) || [];
    drawActions(ovCtx, ovCanvas.width, ovCanvas.height, preview ? [...list, preview] : list);
  }

  async function renderCurrentPage() {
    if (!jsDoc) return;
    await renderPageToCanvas(jsDoc, pageNum, 1.35, baseCanvas);
    ovCanvas.width = baseCanvas.width;
    ovCanvas.height = baseCanvas.height;
    pageLabel.textContent = `Page ${pageNum} / ${jsDoc.numPages}`;
    redrawOverlay();
  }

  function getNormPos(e) {
    const r = ovCanvas.getBoundingClientRect();
    return [
      Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
      Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
    ];
  }

  let active = null;
  ovCanvas.addEventListener("pointerdown", (e) => {
    const [x, y] = getNormPos(e);
    const list = editsByPage.get(pageNum) || [];
    if (tool === "text") {
      const txt = textEl.value.trim();
      if (!txt) return toast("Type text in the toolbar first.");
      list.push({ type: "text", x, y, text: txt, color: colorEl.value, size: Number(sizeEl.value) });
      editsByPage.set(pageNum, list);
      redrawOverlay();
      return;
    }
    ovCanvas.setPointerCapture(e.pointerId);
    if (tool === "draw") {
      active = { type: "draw", color: colorEl.value, size: Number(sizeEl.value), points: [[x, y]] };
    } else {
      active = { type: tool, color: colorEl.value, size: Number(sizeEl.value), sx: x, sy: y, x, y, w: 0, h: 0 };
    }
  });

  ovCanvas.addEventListener("pointermove", (e) => {
    if (!active) return;
    const [x, y] = getNormPos(e);
    if (active.type === "draw") {
      active.points.push([x, y]);
    } else {
      active.x = Math.min(active.sx, x);
      active.y = Math.min(active.sy, y);
      active.w = Math.abs(x - active.sx);
      active.h = Math.abs(y - active.sy);
    }
    redrawOverlay(active);
  });

  ovCanvas.addEventListener("pointerup", () => {
    if (!active) return;
    const list = editsByPage.get(pageNum) || [];
    list.push(active);
    editsByPage.set(pageNum, list);
    active = null;
    redrawOverlay();
  });

  editorWrap.querySelector("#ed-undo").addEventListener("click", () => {
    const list = editsByPage.get(pageNum) || [];
    list.pop();
    redrawOverlay();
  });
  editorWrap.querySelector("#ed-clear").addEventListener("click", () => {
    editsByPage.delete(pageNum);
    redrawOverlay();
  });
  editorWrap.querySelector("#ed-prev").addEventListener("click", () => {
    if (pageNum > 1) {
      pageNum--;
      renderCurrentPage();
    }
  });
  editorWrap.querySelector("#ed-next").addEventListener("click", () => {
    if (jsDoc && pageNum < jsDoc.numPages) {
      pageNum++;
      renderCurrentPage();
    }
  });

  editorWrap.querySelector("#ed-save").addEventListener("click", async () => {
    if (!current || !jsDoc) return;
    const btn = editorWrap.querySelector("#ed-save");
    btn.disabled = true;
    try {
      const doc = await loadPdfLib(current.bytes);
      for (const [pNum, list] of editsByPage.entries()) {
        if (!list.length) continue;
        setStatus(statusHost, `Embedding edits onto page ${pNum}…`, "working");
        const page = doc.getPage(pNum - 1);
        const { width, height } = page.getSize();
        const off = document.createElement("canvas");
        off.width = Math.round(width * 2);
        off.height = Math.round(height * 2);
        drawActions(off.getContext("2d"), off.width, off.height, list);
        const pngBlob = await canvasToBlob(off, "image/png", 1);
        const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
        const img = await doc.embedPng(pngBytes);
        page.drawImage(img, { x: 0, y: 0, width, height });
      }
      const out = await doc.save();
      const name = `${fileBaseName(current.name)}-edited.pdf`;
      downloadPdfBytes(out, name);
      setStatus(
        statusHost,
        `Exported edited PDF with zero watermarks (${formatBytes(out.length)}).`,
        "success",
        makeDownloadBtn("Download Again", () => downloadPdfBytes(out, name))
      );
    } catch (err) {
      setStatus(statusHost, err.message, "error");
    } finally {
      btn.disabled = false;
    }
  });

  const dropzone = createDropzone({
    title: "Drop a PDF to edit, annotate, highlight, whiteout or sign",
    onFiles: async ([file]) => {
      setStatus(statusHost, "Opening PDF in editor…", "working");
      try {
        const bytes = await readFileBytes(file);
        jsDoc = await loadPdfJs(bytes);
        current = { name: file.name, bytes };
        pageNum = 1;
        editsByPage.clear();
        editorWrap.style.display = "";
        await renderCurrentPage();
        setStatus(statusHost, "Ready — pick a tool above and draw, click, or drag directly on the page.", "info");
      } catch (err) {
        setStatus(statusHost, err.message, "error");
      }
    },
  });

  root.append(dropzone, editorWrap, statusHost);
}
