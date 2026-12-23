import JSZip from "jszip";
import { StandardFonts, degrees } from "@cantoo/pdf-lib";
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
  loadPdfLib,
  makeDownloadBtn,
  parsePageRanges,
  readFileBytes,
  renderPageToCanvas,
  rgb,
  safePdfText,
  setStatus,
  toast,
} from "../pdf-core.js";
import { rasterizePdfToBytes } from "./optimize.js";

/* ─── SCAN TO PDF (Camera + Photo Filter) ───────────────────────────────── */
export function mountScanToPdf(root) {
  let stream = null;
  const shots = []; // { dataUrl, canvas }

  const ui = document.createElement("div");
  ui.innerHTML = `
    <div class="editor-toolbar" style="justify-content:space-between">
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn btn-primary" id="sc-start">Start Camera</button>
        <button type="button" class="btn btn-secondary" id="sc-shot" disabled>Capture Page</button>
        <button type="button" class="btn btn-secondary" id="sc-stop" disabled>Stop Camera</button>
        <label class="btn btn-secondary" style="cursor:pointer">Pick Photo<input id="sc-file" type="file" accept="image/*" capture="environment" multiple style="display:none"></label>
      </div>
      <select id="sc-filter" class="select" style="width:auto">
        <option value="enhance">Enhanced Document (Crisp B&amp;W)</option>
        <option value="color">Magic Color Boost</option>
        <option value="orig">Original Photo</option>
      </select>
    </div>
    <div id="sc-cam-wrap" style="display:none;text-align:center;margin-bottom:14px">
      <video id="sc-video" autoplay playsinline style="width:100%;max-height:380px;border-radius:12px;background:#000"></video>
    </div>
    <div id="sc-grid" class="thumb-grid"></div>
    <div class="action-bar" id="sc-actions" style="display:none">
      <button type="button" class="btn btn-primary btn-lg" id="sc-export">Export Scanned PDF</button>
      <button type="button" class="btn btn-secondary" id="sc-clear">Clear Scans</button>
    </div>
  `;
  const statusHost = document.createElement("div");
  const video = ui.querySelector("#sc-video");
  const camWrap = ui.querySelector("#sc-cam-wrap");
  const shotBtn = ui.querySelector("#sc-shot");
  const grid = ui.querySelector("#sc-grid");
  const actions = ui.querySelector("#sc-actions");

  function applyFilter(canvas, mode) {
    if (mode === "orig") return canvas;
    const ctx = canvas.getContext("2d");
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (mode === "enhance") {
        const y = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
        const v = y > 165 ? 255 : Math.max(0, Math.min(255, (y - 50) * 1.6));
        d[i] = d[i + 1] = d[i + 2] = v;
      } else {
        d[i] = Math.min(255, Math.max(0, (d[i] - 128) * 1.25 + 138));
        d[i + 1] = Math.min(255, Math.max(0, (d[i + 1] - 128) * 1.25 + 138));
        d[i + 2] = Math.min(255, Math.max(0, (d[i + 2] - 128) * 1.25 + 138));
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  }

  function renderShots() {
    grid.innerHTML = "";
    actions.style.display = shots.length ? "flex" : "none";
    shots.forEach((s, i) => {
      const card = document.createElement("div");
      card.className = "thumb-card";
      card.innerHTML = `
        <div class="thumb-preview"><img src="${s.dataUrl}" alt="Scan ${i + 1}"></div>
        <div class="thumb-footer"><span>Scan ${i + 1}</span><button type="button" class="btn btn-secondary btn-sm" data-del>✕</button></div>
      `;
      card.querySelector("[data-del]").addEventListener("click", () => { shots.splice(i, 1); renderShots(); });
      grid.appendChild(card);
    });
  }

  const stopBtn = ui.querySelector("#sc-stop");
  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
    video.srcObject = null;
    camWrap.style.display = "none";
    shotBtn.disabled = true;
    stopBtn.disabled = true;
  };
  stopBtn.addEventListener("click", () => { stopCamera(); setStatus(statusHost, "Camera turned off.", "info"); });
  window.addEventListener("pagehide", stopCamera);

  ui.querySelector("#sc-start").addEventListener("click", async () => {
    try {
      stopCamera();
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      video.srcObject = stream;
      camWrap.style.display = "";
      shotBtn.disabled = false;
      stopBtn.disabled = false;
      setStatus(statusHost, "Camera ready! Point at a page and tap Capture Page.", "info");
    } catch {
      setStatus(statusHost, "Camera not available here. Tap 'Pick Photo' to take or choose a picture instead!", "error");
    }
  });

  shotBtn.addEventListener("click", () => {
    if (!stream) return;
    const c = document.createElement("canvas");
    c.width = video.videoWidth || 1280;
    c.height = video.videoHeight || 720;
    c.getContext("2d").drawImage(video, 0, 0, c.width, c.height);
    applyFilter(c, ui.querySelector("#sc-filter").value);
    shots.push({ canvas: c, dataUrl: c.toDataURL("image/jpeg", 0.85) });
    renderShots();
    toast(`Captured page ${shots.length}`);
  });

  ui.querySelector("#sc-file").addEventListener("change", async (e) => {
    for (const f of Array.from(e.target.files || [])) {
      const bm = await createImageBitmap(f);
      const c = document.createElement("canvas");
      c.width = bm.width;
      c.height = bm.height;
      c.getContext("2d").drawImage(bm, 0, 0);
      applyFilter(c, ui.querySelector("#sc-filter").value);
      shots.push({ canvas: c, dataUrl: c.toDataURL("image/jpeg", 0.85) });
    }
    renderShots();
  });

  ui.querySelector("#sc-clear").addEventListener("click", () => { shots.length = 0; renderShots(); });
  ui.querySelector("#sc-export").addEventListener("click", async () => {
    if (!shots.length) return;
    const doc = await PDFDocument.create();
    const [aw, ah] = PAGE_SIZES.A4;
    for (const s of shots) {
      const blob = await canvasToBlob(s.canvas, "image/jpeg", 0.86);
      const img = await doc.embedJpg(new Uint8Array(await blob.arrayBuffer()));
      const land = img.width > img.height;
      const pw = land ? ah : aw, ph = land ? aw : ah;
      const sc = Math.min((pw - 24) / img.width, (ph - 24) / img.height);
      const page = doc.addPage([pw, ph]);
      page.drawImage(img, { x: (pw - img.width * sc) / 2, y: (ph - img.height * sc) / 2, width: img.width * sc, height: img.height * sc });
    }
    const out = await doc.save();
    downloadPdfBytes(out, "scanned-document.pdf");
    setStatus(statusHost, `Exported ${shots.length}-page scanned PDF (${formatBytes(out.length)}).`, "success", makeDownloadBtn("Download Again", () => downloadPdfBytes(out, "scanned-document.pdf")));
  });

  root.append(ui, statusHost);
}

/* ─── GST INVOICE GENERATOR ─────────────────────────────────────────────── */
export function mountGstInvoice(root) {
  const items = [{ desc: "Web Development Service", hsn: "998314", qty: 1, rate: 10000, gst: 18 }];
  const ui = document.createElement("div");
  ui.innerHTML = `
    <div class="options-grid">
      <div class="field"><label>Invoice Number</label><input id="gi-no" class="input" value="INV-2026-001"></div>
      <div class="field"><label>Invoice Date</label><input id="gi-date" type="date" class="input" value="${new Date().toISOString().slice(0, 10)}"></div>
      <div class="field"><label>Tax Type</label><select id="gi-tax" class="select"><option value="intra">Intra-State (CGST + SGST)</option><option value="inter">Inter-State (IGST)</option></select></div>
      <div class="field"><label>Seller Name</label><input id="gi-seller" class="input" value="My Studio Pvt. Ltd."></div>
      <div class="field"><label>Seller GSTIN</label><input id="gi-sgst" class="input" placeholder="22AAAAA0000A1Z5"></div>
      <div class="field"><label>Seller Address</label><input id="gi-saddr" class="input" placeholder="City, State, PIN"></div>
      <div class="field"><label>Buyer Name</label><input id="gi-buyer" class="input" value="Client Company"></div>
      <div class="field"><label>Buyer GSTIN (optional)</label><input id="gi-bgst" class="input" placeholder="27BBBBB0000B1Z5"></div>
      <div class="field"><label>Notes / UPI / Bank Info</label><input id="gi-notes" class="input" placeholder="Payment due within 15 days"></div>
    </div>
    <h3 style="margin:18px 0 8px;font-size:1rem">Line Items</h3>
    <div id="gi-items" class="file-list"></div>
    <button type="button" class="btn btn-secondary btn-sm" id="gi-add">+ Add Item</button>
    <div id="gi-totals" class="stats-grid" style="margin-top:16px"></div>
    <div class="action-bar">
      <button type="button" class="btn btn-primary btn-lg" id="gi-go">Download GST Invoice PDF</button>
    </div>
  `;
  const statusHost = document.createElement("div");
  const listEl = ui.querySelector("#gi-items");
  const totalsEl = ui.querySelector("#gi-totals");

  function calc() {
    let sub = 0, tax = 0;
    for (const it of items) {
      const amt = (Number(it.qty) || 0) * (Number(it.rate) || 0);
      sub += amt;
      tax += amt * ((Number(it.gst) || 0) / 100);
    }
    const mode = ui.querySelector("#gi-tax").value;
    const grand = sub + tax;
    totalsEl.innerHTML = `
      <div class="stat-box"><div class="stat-label">Subtotal</div><div class="stat-value">₹${sub.toFixed(2)}</div></div>
      ${mode === "intra"
        ? `<div class="stat-box"><div class="stat-label">CGST</div><div class="stat-value">₹${(tax / 2).toFixed(2)}</div></div><div class="stat-box"><div class="stat-label">SGST</div><div class="stat-value">₹${(tax / 2).toFixed(2)}</div></div>`
        : `<div class="stat-box"><div class="stat-label">IGST</div><div class="stat-value">₹${tax.toFixed(2)}</div></div>`}
      <div class="stat-box"><div class="stat-label">Grand Total</div><div class="stat-value" style="color:var(--accent)">₹${grand.toFixed(2)}</div></div>
    `;
    return { sub, tax, grand, mode };
  }

  function renderItems() {
    listEl.innerHTML = "";
    items.forEach((it, idx) => {
      const row = document.createElement("div");
      row.className = "options-grid";
      row.style.margin = "0";
      row.style.padding = "10px";
      row.style.border = "1px solid var(--border)";
      row.style.borderRadius = "10px";
      row.innerHTML = `
        <input class="input" data-k="desc" value="${esc(it.desc)}" placeholder="Description">
        <input class="input" data-k="hsn" value="${esc(it.hsn)}" placeholder="HSN/SAC">
        <input class="input" data-k="qty" type="number" min="0" value="${it.qty}" placeholder="Qty">
        <input class="input" data-k="rate" type="number" min="0" value="${it.rate}" placeholder="Rate">
        <select class="select" data-k="gst">
          ${[0, 5, 12, 18, 28].map((r) => `<option value="${r}" ${Number(it.gst) === r ? "selected" : ""}>GST ${r}%</option>`).join("")}
        </select>
        <button type="button" class="btn btn-secondary btn-sm" data-del>Remove</button>
      `;
      row.querySelectorAll("[data-k]").forEach((el) => {
        el.addEventListener("input", () => {
          it[el.dataset.k] = el.value;
          calc();
        });
      });
      row.querySelector("[data-del]").addEventListener("click", () => {
        if (items.length > 1) { items.splice(idx, 1); renderItems(); }
      });
      listEl.appendChild(row);
    });
    calc();
  }

  ui.querySelector("#gi-tax").addEventListener("change", calc);
  ui.querySelector("#gi-add").addEventListener("click", () => {
    items.push({ desc: "Item Description", hsn: "", qty: 1, rate: 0, gst: 18 });
    renderItems();
  });
  renderItems();

  ui.querySelector("#gi-go").addEventListener("click", async () => {
    try {
      const { sub, tax, grand, mode } = calc();
      const doc = await PDFDocument.create();
      const reg = await doc.embedFont(StandardFonts.Helvetica);
      const bold = await doc.embedFont(StandardFonts.HelveticaBold);
      const [pw, ph] = PAGE_SIZES.A4;
      let p = doc.addPage([pw, ph]);
      const m = 42;
      const dark = rgb(0.11, 0.13, 0.19);
      const cols = [m + 6, m + 215, m + 275, m + 318, m + 382, m + 432];
      const clean = safePdfText;
      const drawTableHeader = (yPos) => {
        p.drawRectangle({ x: m, y: yPos - 16, width: pw - m * 2, height: 22, color: dark });
        ["Description", "HSN/SAC", "Qty", "Rate", "GST%", "Amount"].forEach((h, i) =>
          p.drawText(h, { x: cols[i], y: yPos - 9, size: 9, font: bold, color: rgb(1, 1, 1) })
        );
      };

      p.drawRectangle({ x: 0, y: ph - 92, width: pw, height: 92, color: dark });
      p.drawText("TAX INVOICE", { x: m, y: ph - 48, size: 22, font: bold, color: rgb(1, 1, 1) });
      p.drawText(`Invoice #: ${clean(ui.querySelector("#gi-no").value)}`, { x: pw - 210, y: ph - 40, size: 10, font: bold, color: rgb(1, 1, 1) });
      p.drawText(`Date: ${clean(ui.querySelector("#gi-date").value)}`, { x: pw - 210, y: ph - 58, size: 10, font: reg, color: rgb(0.85, 0.87, 0.92) });

      let y = ph - 124;
      p.drawText("FROM", { x: m, y, size: 8, font: bold, color: rgb(0.5, 0.52, 0.58) });
      p.drawText("BILL TO", { x: pw / 2 + 10, y, size: 8, font: bold, color: rgb(0.5, 0.52, 0.58) });
      y -= 15;
      p.drawText(clean(ui.querySelector("#gi-seller").value), { x: m, y, size: 11, font: bold });
      p.drawText(clean(ui.querySelector("#gi-buyer").value), { x: pw / 2 + 10, y, size: 11, font: bold });
      y -= 14;
      const sg = ui.querySelector("#gi-sgst").value;
      const bg = ui.querySelector("#gi-bgst").value;
      if (sg) p.drawText(`GSTIN: ${clean(sg)}`, { x: m, y, size: 9, font: reg });
      if (bg) p.drawText(`GSTIN: ${clean(bg)}`, { x: pw / 2 + 10, y, size: 9, font: reg });
      y -= 14;
      const sa = ui.querySelector("#gi-saddr").value;
      if (sa) p.drawText(clean(sa), { x: m, y, size: 9, font: reg });

      y -= 34;
      drawTableHeader(y);
      y -= 32;
      for (const it of items) {
        if (y < 120) {
          p = doc.addPage([pw, ph]);
          y = ph - 52;
          drawTableHeader(y);
          y -= 32;
        }
        const amt = (Number(it.qty) || 0) * (Number(it.rate) || 0);
        p.drawText(clean(it.desc).slice(0, 34), { x: cols[0], y, size: 9.5, font: reg });
        p.drawText(clean(it.hsn), { x: cols[1], y, size: 9, font: reg });
        p.drawText(String(it.qty), { x: cols[2], y, size: 9, font: reg });
        p.drawText(`Rs.${Number(it.rate).toFixed(2)}`, { x: cols[3], y, size: 9, font: reg });
        p.drawText(`${it.gst}%`, { x: cols[4], y, size: 9, font: reg });
        p.drawText(`Rs.${amt.toFixed(2)}`, { x: cols[5], y, size: 9, font: bold });
        p.drawLine({ start: { x: m, y: y - 7 }, end: { x: pw - m, y: y - 7 }, thickness: 0.5, color: rgb(0.88, 0.89, 0.92) });
        y -= 24;
      }
      if (y < 120) { p = doc.addPage([pw, ph]); y = ph - 64; }

      y -= 18;
      const rx = pw - 220;
      const rowT = (lbl, val, isBold = false) => {
        p.drawText(lbl, { x: rx, y, size: isBold ? 11 : 9.5, font: isBold ? bold : reg });
        p.drawText(`Rs.${val.toFixed(2)}`, { x: pw - m - 80, y, size: isBold ? 11 : 9.5, font: isBold ? bold : reg });
        y -= 18;
      };
      rowT("Subtotal", sub);
      if (mode === "intra") { rowT("CGST", tax / 2); rowT("SGST", tax / 2); }
      else rowT("IGST", tax);
      rowT("Grand Total", grand, true);

      const note = ui.querySelector("#gi-notes").value;
      if (note) p.drawText(`Note: ${clean(note)}`, { x: m, y: 58, size: 9, font: reg, color: rgb(0.35, 0.37, 0.42) });
      p.drawText("Generated locally with My Type PDF", { x: m, y: 34, size: 8, font: reg, color: rgb(0.6, 0.62, 0.66) });

      const out = await doc.save();
      const name = `${fileBaseName(ui.querySelector("#gi-no").value || "gst-invoice")}.pdf`;
      downloadPdfBytes(out, name);
      setStatus(statusHost, `GST Invoice PDF ready (${name}).`, "success", makeDownloadBtn("Download Again", () => downloadPdfBytes(out, name)));
    } catch (err) {
      setStatus(statusHost, err.message, "error");
    }
  });

  root.append(ui, statusHost);
}

/* ─── N-UP (MULTI-PAGE PER SHEET) ───────────────────────────────────────── */
export function mountPdfNup(root) {
  let current = null;
  const controls = document.createElement("div");
  controls.style.display = "none";
  controls.innerHTML = `
    <div class="options-grid">
      <div class="field">
        <label for="nu-count">Pages per Sheet</label>
        <select id="nu-count" class="select">
          <option value="2">2-up (2 pages side by side)</option>
          <option value="4" selected>4-up (2 × 2 grid)</option>
          <option value="6">6-up (3 × 2 grid)</option>
          <option value="9">9-up (3 × 3 grid)</option>
        </select>
      </div>
      <div class="field"><label for="nu-size">Sheet Size</label><select id="nu-size" class="select"><option value="A4">A4</option><option value="Letter">US Letter</option></select></div>
      <div class="field" style="justify-content:flex-end"><label class="checkbox-row"><input id="nu-border" type="checkbox" checked> Draw hairline page borders</label></div>
    </div>
    <div class="action-bar"><button type="button" class="btn btn-primary btn-lg" id="nu-go">Generate N-Up PDF</button></div>
  `;
  const statusHost = document.createElement("div");

  const dropzone = createDropzone({
    title: "Drop a PDF to place 2, 4, 6, or 9 pages per sheet",
    onFiles: async ([file]) => {
      try {
        const bytes = await readFileBytes(file);
        const doc = await loadPdfLib(bytes);
        current = { name: file.name, bytes, pageCount: doc.getPageCount() };
        controls.style.display = "";
        setStatus(statusHost, `Loaded ${file.name} (${current.pageCount} pages). Pick a layout and click Generate!`, "info");
      } catch (err) {
        setStatus(statusHost, friendlyError(err), "error");
      }
    },
  });

  controls.querySelector("#nu-go").addEventListener("click", async () => {
    if (!current) return;
    setStatus(statusHost, "Arranging multi-page sheets…", "working");
    try {
      const n = Number(controls.querySelector("#nu-count").value) || 4;
      const [bw, bh] = PAGE_SIZES[controls.querySelector("#nu-size").value] || PAGE_SIZES.A4;
      const layout = { 2: [2, 1, true], 4: [2, 2, false], 6: [3, 2, true], 9: [3, 3, false] }[n];
      const [cols, rows, land] = layout;
      const pw = land ? bh : bw, ph = land ? bw : bh;
      const margin = 18, gap = 10;
      const cellW = (pw - margin * 2 - gap * (cols - 1)) / cols;
      const cellH = (ph - margin * 2 - gap * (rows - 1)) / rows;
      const drawBorder = controls.querySelector("#nu-border").checked;

      const src = await loadPdfLib(current.bytes);
      const out = await PDFDocument.create();
      const embedded = await out.embedPdf(src, src.getPageIndices());

      for (let i = 0; i < embedded.length; i += n) {
        const sheet = out.addPage([pw, ph]);
        for (let j = 0; j < n && i + j < embedded.length; j++) {
          const ep = embedded[i + j];
          const col = j % cols;
          const row = Math.floor(j / cols);
          const bx = margin + col * (cellW + gap);
          const by = ph - margin - (row + 1) * cellH - row * gap;
          const sc = Math.min(cellW / ep.width, cellH / ep.height);
          const dw = ep.width * sc, dh = ep.height * sc;
          sheet.drawPage(ep, { x: bx + (cellW - dw) / 2, y: by + (cellH - dh) / 2, width: dw, height: dh });
          if (drawBorder) sheet.drawRectangle({ x: bx, y: by, width: cellW, height: cellH, borderColor: rgb(0.75, 0.77, 0.82), borderWidth: 0.6 });
        }
      }
      const outBytes = await out.save();
      const name = `${fileBaseName(current.name)}-${n}up.pdf`;
      downloadPdfBytes(outBytes, name);
      setStatus(statusHost, `Packed ${embedded.length} pages onto ${out.getPageCount()} sheet(s).`, "success", makeDownloadBtn("Download Again", () => downloadPdfBytes(outBytes, name)));
    } catch (err) {
      setStatus(statusHost, err.message, "error");
    }
  });

  root.append(dropzone, controls, statusHost);
}

/* ─── BOOKLET CREATOR (Saddle-Stitch Imposition) ───────────────────────── */
export function mountPdfBooklet(root) {
  let current = null;
  const controls = document.createElement("div");
  controls.style.display = "none";
  controls.innerHTML = `
    <div class="options-grid">
      <div class="field"><label for="bk-size">Paper Size (Landscape Spread)</label><select id="bk-size" class="select"><option value="A4">A4 Landscape</option><option value="Letter">US Letter Landscape</option></select></div>
    </div>
    <div class="action-bar"><button type="button" class="btn btn-primary btn-lg" id="bk-go">Create Foldable Booklet PDF</button></div>
  `;
  const statusHost = document.createElement("div");

  const dropzone = createDropzone({
    title: "Drop a PDF to arrange pages for double-sided folding & stapling",
    onFiles: async ([file]) => {
      try {
        const bytes = await readFileBytes(file);
        const doc = await loadPdfLib(bytes);
        current = { name: file.name, bytes, pageCount: doc.getPageCount() };
        controls.style.display = "";
        setStatus(statusHost, `Loaded ${file.name} (${current.pageCount} pages; auto-pads to a multiple of 4).`, "info");
      } catch (err) {
        setStatus(statusHost, friendlyError(err), "error");
      }
    },
  });

  controls.querySelector("#bk-go").addEventListener("click", async () => {
    if (!current) return;
    setStatus(statusHost, "Imposing saddle-stitch booklet spreads…", "working");
    try {
      const [bw, bh] = PAGE_SIZES[controls.querySelector("#bk-size").value] || PAGE_SIZES.A4;
      const pw = bh, ph = bw;
      const src = await loadPdfLib(current.bytes);
      const out = await PDFDocument.create();
      const embedded = await out.embedPdf(src, src.getPageIndices());
      const total = Math.ceil(embedded.length / 4) * 4;
      const place = (sheet, idx, right) => {
        if (idx < 0 || idx >= embedded.length) return;
        const ep = embedded[idx];
        const hw = pw / 2 - 12;
        const hh = ph - 20;
        const sc = Math.min(hw / ep.width, hh / ep.height);
        const dw = ep.width * sc, dh = ep.height * sc;
        const bx = right ? pw / 2 + 4 : 8;
        sheet.drawPage(ep, { x: bx + (hw - dw) / 2, y: 10 + (hh - dh) / 2, width: dw, height: dh });
      };
      for (let i = 0; i < total / 4; i++) {
        // Front of sheet: [last - 2i, 2i]
        const front = out.addPage([pw, ph]);
        place(front, total - 1 - 2 * i, false);
        place(front, 2 * i, true);
        // Back of sheet: [2i + 1, last - 2i - 1]
        const back = out.addPage([pw, ph]);
        place(back, 2 * i + 1, false);
        place(back, total - 2 - 2 * i, true);
      }
      const bytes = await out.save();
      const name = `${fileBaseName(current.name)}-booklet.pdf`;
      downloadPdfBytes(bytes, name);
      setStatus(statusHost, `Created ${out.getPageCount()} duplex spread(s) (${total / 4} physical sheets). Print double-sided, flip on short edge!`, "success", makeDownloadBtn("Download Again", () => downloadPdfBytes(bytes, name)));
    } catch (err) {
      setStatus(statusHost, err.message, "error");
    }
  });

  root.append(dropzone, controls, statusHost);
}

/* ─── BLANK PAGE REMOVER ────────────────────────────────────────────────── */
export function mountBlankPageRemover(root) {
  let current = null;
  let metrics = []; // { idx, whitePct, thumb }
  const controls = document.createElement("div");
  controls.style.display = "none";
  controls.innerHTML = `
    <div class="options-grid">
      <div class="field"><label for="bl-thresh">Blank Threshold: <span id="bl-tv">99.2%</span> white</label><input id="bl-thresh" type="range" min="92" max="99.9" step="0.1" value="99.2"></div>
    </div>
    <div id="bl-grid" class="thumb-grid"></div>
    <div class="action-bar"><button type="button" class="btn btn-primary btn-lg" id="bl-go">Remove Flagged Blank Pages</button></div>
  `;
  const statusHost = document.createElement("div");
  const thresh = controls.querySelector("#bl-thresh");
  const grid = controls.querySelector("#bl-grid");

  const manualOverride = new Map(); // idx -> boolean (true = delete, false = keep)

  function isPageBlank(m, t) {
    return manualOverride.has(m.idx) ? manualOverride.get(m.idx) : m.whitePct >= t;
  }

  function renderGrid() {
    const t = Number(thresh.value);
    controls.querySelector("#bl-tv").textContent = `${t.toFixed(1)}%`;
    grid.innerHTML = "";
    let flagged = 0;
    for (const m of metrics) {
      const isBlank = isPageBlank(m, t);
      if (isBlank) flagged++;
      const card = document.createElement("div");
      card.className = `thumb-card ${isBlank ? "marked-delete" : ""}`;
      card.title = "Click to toggle Keep / Remove";
      card.innerHTML = `
        <div class="thumb-preview"><img src="${m.thumb}" alt="Page ${m.idx + 1}"></div>
        <div class="thumb-footer"><span>Page ${m.idx + 1}</span><span>${isBlank ? "Remove" : `${m.whitePct.toFixed(1)}% white`}</span></div>
      `;
      card.addEventListener("click", () => {
        manualOverride.set(m.idx, !isBlank);
        renderGrid();
      });
      grid.appendChild(card);
    }
    setStatus(statusHost, `${flagged} page(s) marked to remove. Tap any page card to flip Keep / Remove.`, "info");
  }
  thresh.addEventListener("input", () => { manualOverride.clear(); renderGrid(); });

  const dropzone = createDropzone({
    title: "Drop a scanned PDF to auto-detect & remove blank pages",
    onFiles: async ([file]) => {
      setStatus(statusHost, "Scanning page brightness locally…", "working");
      try {
        const bytes = await readFileBytes(file);
        const jsDoc = await loadPdfJs(bytes);
        current = { name: file.name, bytes };
        metrics = [];
        for (let p = 1; p <= jsDoc.numPages; p++) {
          const { canvas } = await renderPageToCanvas(jsDoc, p, 0.35);
          const data = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
          let white = 0;
          const total = data.length / 4;
          for (let i = 0; i < data.length; i += 4) {
            if (data[i] > 240 && data[i + 1] > 240 && data[i + 2] > 240) white++;
          }
          metrics.push({ idx: p - 1, whitePct: (white / total) * 100, thumb: canvas.toDataURL("image/jpeg", 0.65) });
        }
        controls.style.display = "";
        renderGrid();
      } catch (err) {
        setStatus(statusHost, err.message, "error");
      }
    },
  });

  controls.querySelector("#bl-go").addEventListener("click", async () => {
    if (!current) return;
    const t = Number(thresh.value);
    const keep = metrics.filter((m) => !isPageBlank(m, t)).map((m) => m.idx);
    if (!keep.length) return setStatus(statusHost, "Every page would be removed — lower the threshold slightly.", "error");
    const src = await loadPdfLib(current.bytes);
    const out = await PDFDocument.create();
    const copied = await out.copyPages(src, keep);
    copied.forEach((p) => out.addPage(p));
    const outBytes = await out.save();
    const name = `${fileBaseName(current.name)}-no-blanks.pdf`;
    downloadPdfBytes(outBytes, name);
    setStatus(statusHost, `Removed ${metrics.length - keep.length} blank page(s). Kept ${keep.length} pages.`, "success", makeDownloadBtn("Download Again", () => downloadPdfBytes(outBytes, name)));
  });

  root.append(dropzone, controls, statusHost);
}

/* ─── ADD IMAGE / LOGO / STAMP TO PDF ───────────────────────────────────── */
export function mountStampImagePdf(root) {
  let current = null;
  let imgFile = null;

  const controls = document.createElement("div");
  controls.style.display = "none";
  controls.innerHTML = `
    <div class="options-grid">
      <div class="field"><label for="st-img">Stamp / Logo / Signature Image (PNG/JPG)</label><input id="st-img" type="file" accept="image/png,image/jpeg,image/webp" class="input"></div>
      <div class="field"><label for="st-pos">Position</label><select id="st-pos" class="select"><option value="bottom-right">Bottom Right</option><option value="bottom-left">Bottom Left</option><option value="top-right">Top Right</option><option value="top-left">Top Left</option><option value="center">Center</option></select></div>
      <div class="field"><label for="st-w">Width (pt)</label><input id="st-w" type="number" min="20" max="500" value="120" class="input"></div>
      <div class="field"><label for="st-op">Opacity (0.1 – 1.0)</label><input id="st-op" type="number" step="0.05" min="0.1" max="1" value="0.9" class="input"></div>
      <div class="field"><label for="st-pages">Pages (blank = all)</label><input id="st-pages" class="input" placeholder="e.g. 1, 3-5"></div>
    </div>
    <div class="action-bar"><button type="button" class="btn btn-primary btn-lg" id="st-go">Stamp Image & Download</button></div>
  `;
  const statusHost = document.createElement("div");
  controls.querySelector("#st-img").addEventListener("change", (e) => { imgFile = e.target.files?.[0] || null; });

  async function embedAnyImage(doc, file) {
    const t = (file.type || "").toLowerCase();
    const raw = new Uint8Array(await file.arrayBuffer());
    if (t.includes("png")) return doc.embedPng(raw);
    if (t.includes("jpeg") || t.includes("jpg")) return doc.embedJpg(raw);
    // WebP / GIF / BMP safe conversion via Canvas -> PNG (preserves transparency!)
    const bm = await createImageBitmap(file);
    const c = document.createElement("canvas");
    c.width = bm.width;
    c.height = bm.height;
    c.getContext("2d").drawImage(bm, 0, 0);
    const blob = await canvasToBlob(c, "image/png", 1);
    return doc.embedPng(new Uint8Array(await blob.arrayBuffer()));
  }

  const dropzone = createDropzone({
    title: "Drop a PDF to stamp a logo, seal, or signature image",
    onFiles: async ([file]) => {
      try {
        const bytes = await readFileBytes(file);
        const doc = await loadPdfLib(bytes);
        current = { name: file.name, bytes, pageCount: doc.getPageCount() };
        controls.style.display = "";
        setStatus(statusHost, `Loaded ${file.name} (${current.pageCount} pages). Choose your image below.`, "info");
      } catch (err) {
        setStatus(statusHost, friendlyError(err), "error");
      }
    },
  });

  controls.querySelector("#st-go").addEventListener("click", async () => {
    if (!current) return;
    if (!imgFile) return setStatus(statusHost, "Select a PNG, JPG, or WebP stamp image first.", "error");
    try {
      const doc = await loadPdfLib(current.bytes);
      const img = await embedAnyImage(doc, imgFile);
      const tw = Math.max(20, Number(controls.querySelector("#st-w").value) || 120);
      const th = (img.height / img.width) * tw;
      const opacity = Math.min(1, Math.max(0.1, Number(controls.querySelector("#st-op").value) || 0.9));
      const pos = controls.querySelector("#st-pos").value;
      const rangeVal = controls.querySelector("#st-pages").value.trim();
      const target = rangeVal ? parsePageRanges(rangeVal, doc.getPageCount()) : doc.getPageIndices();
      const margin = 28;
      target.forEach((i) => {
        const p = doc.getPage(i);
        const { width, height } = p.getSize();
        const x = pos === "center" ? (width - tw) / 2 : pos.endsWith("right") ? width - tw - margin : margin;
        const y = pos === "center" ? (height - th) / 2 : pos.startsWith("top") ? height - th - margin : margin;
        p.drawImage(img, { x, y, width: tw, height: th, opacity });
      });
      const out = await doc.save();
      const name = `${fileBaseName(current.name)}-stamped.pdf`;
      downloadPdfBytes(out, name);
      setStatus(statusHost, `Stamped image on ${target.length} page(s).`, "success", makeDownloadBtn("Download Again", () => downloadPdfBytes(out, name)));
    } catch (err) {
      setStatus(statusHost, err.message, "error");
    }
  });

  root.append(dropzone, controls, statusHost);
}

/* ─── FINGERPRINT PDF (Leak Tracker) ────────────────────────────────────── */
export function mountFingerprintPdf(root) {
  let current = null;
  const controls = document.createElement("div");
  controls.style.display = "none";
  controls.innerHTML = `
    <div class="field" style="margin:14px 0">
      <label for="fp-list">Recipients (one per line — generates a uniquely fingerprinted PDF for each)</label>
      <textarea id="fp-list" class="textarea" style="min-height:130px" placeholder="alice@company.com&#10;bob@partner.org&#10;reviewer-03"></textarea>
    </div>
    <div class="options-grid">
      <div class="field"><label for="fp-prefix">Label Prefix</label><input id="fp-prefix" class="input" value="Licensed to: "></div>
      <div class="field"><label for="fp-op">Watermark Opacity</label><input id="fp-op" type="number" step="0.02" min="0.03" max="0.5" value="0.12" class="input"></div>
    </div>
    <div class="action-bar"><button type="button" class="btn btn-primary btn-lg" id="fp-go">Generate Fingerprinted ZIP</button></div>
  `;
  const statusHost = document.createElement("div");

  const dropzone = createDropzone({
    title: "Drop a confidential PDF to generate uniquely fingerprinted copies",
    onFiles: async ([file]) => {
      try {
        const bytes = await readFileBytes(file);
        await loadPdfLib(bytes);
        current = { name: file.name, bytes };
        controls.style.display = "";
        setStatus(statusHost, `Loaded ${file.name}. Type one recipient name or email per line below.`, "info");
      } catch (err) {
        setStatus(statusHost, friendlyError(err), "error");
      }
    },
  });

  controls.querySelector("#fp-go").addEventListener("click", async () => {
    if (!current) return;
    const people = controls.querySelector("#fp-list").value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    if (!people.length) return setStatus(statusHost, "Add at least one recipient line.", "error");
    const prefix = controls.querySelector("#fp-prefix").value;
    const opacity = Math.min(0.5, Math.max(0.03, Number(controls.querySelector("#fp-op").value) || 0.12));
    const zip = new JSZip();
    const base = fileBaseName(current.name);
    for (let i = 0; i < people.length; i++) {
      const who = people[i];
      const traceId = `FP-${Date.now().toString(36).toUpperCase()}-${String(i + 1).padStart(3, "0")}`;
      setStatus(statusHost, `Fingerprinting copy ${i + 1}/${people.length}…`, "working");
      const doc = await loadPdfLib(current.bytes);
      const font = await doc.embedFont(StandardFonts.Helvetica);
      doc.setKeywords([`trace:${traceId}`, `recipient:${who}`]);
      doc.getPages().forEach((p) => {
        const { width, height } = p.getSize();
        const txt = safePdfText(`${prefix}${who} · ${traceId}`);
        const wmSize = Math.max(12, Math.min(24, width / 26));
        p.drawText(txt, { x: 24, y: 12, size: 7.5, font, color: rgb(0.4, 0.42, 0.46), opacity: 0.7 });
        p.drawText(txt, { x: 36, y: height / 2, size: wmSize, font, color: rgb(0.5, 0.2, 0.2), opacity, rotate: degrees(35) });
      });
      zip.file(`${base}-${fileBaseName(who)}.pdf`, await doc.save());
    }
    const zipBlob = await zip.generateAsync({ type: "blob" });
    const zipName = `${base}-fingerprinted.zip`;
    downloadBlob(zipBlob, zipName);
    setStatus(statusHost, `Generated ${people.length} uniquely traced PDF(s) in ${zipName}.`, "success", makeDownloadBtn("Download ZIP Again", () => downloadBlob(zipBlob, zipName)));
  });

  root.append(dropzone, controls, statusHost);
}

/* ─── BATCH PDF PROCESSOR ───────────────────────────────────────────────── */
export function mountBatchPdf(root) {
  const queue = []; // { name, bytes, size }
  const listEl = document.createElement("div");
  listEl.className = "file-list";
  const controls = document.createElement("div");
  controls.style.display = "none";
  controls.innerHTML = `
    <div class="options-grid">
      <div class="field">
        <label for="bt-op">Batch Operation</label>
        <select id="bt-op" class="select">
          <option value="strip">Strip All Hidden Metadata</option>
          <option value="flatten">Flatten Form Fields</option>
          <option value="rotate90">Rotate 90° Clockwise</option>
          <option value="compress">Compress (Balanced)</option>
          <option value="watermark">Stamp Watermark</option>
          <option value="numbers">Add Page Numbers</option>
          <option value="encrypt">Encrypt All (AES-256)</option>
        </select>
      </div>
      <div class="field" id="bt-param-wrap" style="display:none"><label id="bt-param-lbl">Value</label><input id="bt-param" class="input" placeholder=""></div>
    </div>
    <div class="action-bar">
      <button type="button" class="btn btn-primary btn-lg" id="bt-go">Process All &amp; Download ZIP</button>
      <button type="button" class="btn btn-secondary" id="bt-clear">Clear Queue</button>
    </div>
  `;
  const statusHost = document.createElement("div");
  const opSel = controls.querySelector("#bt-op");
  const paramWrap = controls.querySelector("#bt-param-wrap");
  const paramLbl = controls.querySelector("#bt-param-lbl");
  const paramInp = controls.querySelector("#bt-param");

  opSel.addEventListener("change", () => {
    if (opSel.value === "watermark") { paramWrap.style.display = ""; paramLbl.textContent = "Watermark Text"; paramInp.type = "text"; paramInp.value = "CONFIDENTIAL"; }
    else if (opSel.value === "encrypt") { paramWrap.style.display = ""; paramLbl.textContent = "Password for All PDFs"; paramInp.type = "password"; paramInp.value = ""; }
    else paramWrap.style.display = "none";
  });

  function renderQueue() {
    listEl.innerHTML = "";
    controls.style.display = queue.length ? "" : "none";
    queue.forEach((f, i) => {
      const r = document.createElement("div");
      r.className = "file-row";
      r.innerHTML = `<div class="file-row-info"><div class="file-row-name">${esc(f.name)}</div><div class="file-row-meta">${formatBytes(f.size)}</div></div><button type="button" class="btn btn-secondary btn-sm">✕</button>`;
      r.querySelector("button").addEventListener("click", () => { queue.splice(i, 1); renderQueue(); });
      listEl.appendChild(r);
    });
  }

  const dropzone = createDropzone({
    multiple: true,
    title: "Drop multiple PDFs for batch processing",
    subtitle: "Process dozens of files at once and download everything as one ZIP.",
    onFiles: async (files) => {
      for (const f of files) queue.push({ name: f.name, bytes: await readFileBytes(f), size: f.size });
      renderQueue();
      setStatus(statusHost, `${queue.length} PDF(s) queued.`, "info");
    },
  });

  controls.querySelector("#bt-clear").addEventListener("click", () => { queue.length = 0; renderQueue(); setStatus(statusHost, ""); });
  controls.querySelector("#bt-go").addEventListener("click", async () => {
    if (!queue.length) return;
    const op = opSel.value;
    if (op === "encrypt" && !paramInp.value) return setStatus(statusHost, "Enter a password for encryption.", "error");
    const zip = new JSZip();
    let ok = 0;
    for (let i = 0; i < queue.length; i++) {
      const f = queue[i];
      setStatus(statusHost, `Processing ${i + 1}/${queue.length}: ${f.name}…`, "working");
      try {
        let out;
        if (op === "compress") {
          out = await rasterizePdfToBytes(f.bytes, { scale: 1.2, quality: 0.62 });
        } else {
          const doc = await loadPdfLib(f.bytes);
          if (op === "strip") { doc.setTitle(""); doc.setAuthor(""); doc.setSubject(""); doc.setKeywords([]); doc.setCreator(""); doc.setProducer(""); }
          else if (op === "flatten") doc.getForm().flatten();
          else if (op === "rotate90") doc.getPages().forEach((p) => p.setRotation(degrees(((p.getRotation().angle || 0) + 90) % 360)));
          else if (op === "watermark") {
            const font = await doc.embedFont(StandardFonts.HelveticaBold);
            const txt = safePdfText(paramInp.value || "CONFIDENTIAL");
            doc.getPages().forEach((p) => { const { width, height } = p.getSize(); p.drawText(txt, { x: width * 0.2, y: height / 2, size: 42, font, color: rgb(0.85, 0.15, 0.15), opacity: 0.22, rotate: degrees(45) }); });
          } else if (op === "numbers") {
            const font = await doc.embedFont(StandardFonts.Helvetica);
            const ps = doc.getPages();
            ps.forEach((p, idx) => p.drawText(`${idx + 1} / ${ps.length}`, { x: p.getSize().width / 2 - 14, y: 18, size: 9, font }));
          } else if (op === "encrypt") {
            doc.encrypt({ userPassword: paramInp.value, ownerPassword: paramInp.value, algorithm: "AES-256" });
          }
          out = await doc.save();
        }
        zip.file(`${fileBaseName(f.name)}-${op}.pdf`, out);
        ok++;
      } catch (err) {
        toast(`Skipped ${f.name}: ${err.message}`);
      }
    }
    const zipBlob = await zip.generateAsync({ type: "blob" });
    downloadBlob(zipBlob, `mytypepdf-batch-${op}.zip`);
    setStatus(statusHost, `Processed ${ok}/${queue.length} PDF(s) into mytypepdf-batch-${op}.zip (${formatBytes(zipBlob.size)}).`, "success", makeDownloadBtn("Download ZIP Again", () => downloadBlob(zipBlob, `mytypepdf-batch-${op}.zip`)));
  });

  root.append(dropzone, listEl, controls, statusHost);
}
