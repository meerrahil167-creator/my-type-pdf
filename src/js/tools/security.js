import {
  PDFDocument,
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
  readFileBytes,
  renderPageToCanvas,
  setStatus,
} from "../pdf-core.js";

/* ─── ENCRYPT PDF (AES-256) ─────────────────────────────────────────────── */
export function mountEncryptPdf(root) {
  let current = null;
  const controls = document.createElement("div");
  controls.style.display = "none";
  const statusHost = document.createElement("div");

  controls.innerHTML = `
    <div class="file-list"><div class="file-row"><div class="file-row-info"><div class="file-row-name" data-fname></div><div class="file-row-meta" data-fmeta></div></div></div></div>
    <div class="options-grid">
      <div class="field"><label for="enc-user">Open Password (User Password)</label><input id="enc-user" type="password" class="input" placeholder="Required to view PDF"></div>
      <div class="field"><label for="enc-owner">Permissions Password (optional)</label><input id="enc-owner" type="password" class="input" placeholder="Defaults to Open Password"></div>
      <div class="field">
        <label for="enc-print">Printing Permission</label>
        <select id="enc-print" class="select">
          <option value="highResolution">Allow High-Res Printing</option>
          <option value="lowResolution">Low-Res Only</option>
          <option value="none">Block Printing</option>
        </select>
      </div>
      <div class="field" style="justify-content:flex-end;gap:10px">
        <label class="checkbox-row"><input id="enc-copy" type="checkbox"> Allow copying text & images</label>
        <label class="checkbox-row"><input id="enc-mod" type="checkbox"> Allow editing / modifying</label>
      </div>
    </div>
    <div class="action-bar">
      <button type="button" class="btn btn-primary btn-lg" id="enc-go">Encrypt with AES-256 & Download</button>
    </div>
  `;

  const dropzone = createDropzone({
    title: "Drop a PDF to lock with AES-256 encryption",
    subtitle: "Passwords never leave your browser — pure local cryptography.",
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

  controls.querySelector("#enc-go").addEventListener("click", async () => {
    if (!current) return;
    const userPassword = controls.querySelector("#enc-user").value;
    const ownerPassword = controls.querySelector("#enc-owner").value || userPassword;
    if (!userPassword) return setStatus(statusHost, "Enter an open password first.", "error");
    const printVal = controls.querySelector("#enc-print").value;
    const printing = printVal === "none" ? false : printVal;
    const copying = controls.querySelector("#enc-copy").checked;
    const modifying = controls.querySelector("#enc-mod").checked;
    setStatus(statusHost, "Encrypting with AES-256 locally…", "working");
    try {
      const doc = await loadPdfLib(current.bytes);
      doc.encrypt({
        userPassword,
        ownerPassword,
        algorithm: "AES-256",
        permissions: { printing, copying, modifying },
      });
      const out = await doc.save();
      const name = `${fileBaseName(current.name)}-encrypted.pdf`;
      downloadPdfBytes(out, name);
      setStatus(
        statusHost,
        `Encrypted with AES-256 (${formatBytes(out.length)}). Save your password safely — it cannot be recovered.`,
        "success",
        makeDownloadBtn("Download Again", () => downloadPdfBytes(out, name))
      );
    } catch (err) {
      setStatus(statusHost, `Encryption failed: ${err.message}`, "error");
    }
  });

  root.append(dropzone, controls, statusHost);
}

/* ─── REMOVE PASSWORD ───────────────────────────────────────────────────── */
export function mountRemovePassword(root) {
  let current = null;
  const controls = document.createElement("div");
  controls.style.display = "none";
  const statusHost = document.createElement("div");

  controls.innerHTML = `
    <div class="file-list"><div class="file-row"><div class="file-row-info"><div class="file-row-name" data-fname></div><div class="file-row-meta" data-fmeta></div></div></div></div>
    <div class="options-grid">
      <div class="field"><label for="un-pass">Current PDF Password</label><input id="un-pass" type="password" class="input" placeholder="Enter the known password"></div>
    </div>
    <div class="action-bar">
      <button type="button" class="btn btn-primary btn-lg" id="un-go">Unlock & Download</button>
    </div>
  `;

  const dropzone = createDropzone({
    title: "Drop a password-protected PDF to unlock",
    subtitle: "Requires the authorized password. Decrypted strictly inside your browser.",
    onFiles: async ([file]) => {
      const bytes = await readFileBytes(file);
      current = { name: file.name, bytes };
      controls.querySelector("[data-fname]").textContent = file.name;
      controls.querySelector("[data-fmeta]").textContent = formatBytes(file.size);
      controls.style.display = "";
      setStatus(statusHost, "Enter the password to decrypt.", "info");
    },
  });

  controls.querySelector("#un-go").addEventListener("click", async () => {
    if (!current) return;
    const password = controls.querySelector("#un-pass").value;
    setStatus(statusHost, "Decrypting PDF…", "working");
    try {
      const src = await PDFDocument.load(current.bytes, { password });
      const fresh = await PDFDocument.create();
      const copied = await fresh.copyPages(src, src.getPageIndices());
      copied.forEach((p) => fresh.addPage(p));
      const out = await fresh.save();
      const name = `${fileBaseName(current.name)}-unlocked.pdf`;
      downloadPdfBytes(out, name);
      setStatus(
        statusHost,
        `Unlocked cleanly (${fresh.getPageCount()} pages, ${formatBytes(out.length)}).`,
        "success",
        makeDownloadBtn("Download Again", () => downloadPdfBytes(out, name))
      );
    } catch (err) {
      setStatus(statusHost, "Incorrect password or unsupported encryption format. Please double-check and try again.", "error");
    }
  });

  root.append(dropzone, controls, statusHost);
}

/* ─── REDACT PDF (True raster wipe) ─────────────────────────────────────── */
export function mountRedactPdf(root) {
  let current = null;
  let jsDoc = null;
  let pageNum = 1;
  const boxesByPage = new Map(); // pageNum -> [{x,y,w,h}] normalized

  const wrap = document.createElement("div");
  wrap.style.display = "none";
  const statusHost = document.createElement("div");

  wrap.innerHTML = `
    <div class="editor-toolbar" style="justify-content:space-between">
      <div style="display:flex;gap:8px;align-items:center">
        <button type="button" class="btn btn-sm btn-secondary" id="rd-prev">← Prev</button>
        <span id="rd-label" style="font-size:0.88rem;font-weight:700">Page 1 / 1</span>
        <button type="button" class="btn btn-sm btn-secondary" id="rd-next">Next →</button>
        <button type="button" class="btn btn-sm btn-secondary" id="rd-undo">Undo Box</button>
        <button type="button" class="btn btn-sm btn-secondary" id="rd-clear">Clear Page</button>
      </div>
      <button type="button" class="btn btn-danger" id="rd-go">Permanently Redact & Download</button>
    </div>
    <p style="font-size:0.84rem;color:var(--text-muted);margin:0 0 10px">Drag black boxes over sensitive info. Redacted pages are rasterized so hidden underlying text is completely destroyed.</p>
    <div class="canvas-stage">
      <div class="canvas-stack">
        <canvas id="rd-base"></canvas>
        <canvas id="rd-ov" class="overlay"></canvas>
      </div>
    </div>
  `;

  const base = wrap.querySelector("#rd-base");
  const ov = wrap.querySelector("#rd-ov");
  const ctx = ov.getContext("2d");
  const label = wrap.querySelector("#rd-label");

  function drawOverlay(preview = null) {
    ctx.clearRect(0, 0, ov.width, ov.height);
    ctx.fillStyle = "#000000";
    for (const b of boxesByPage.get(pageNum) || []) {
      ctx.fillRect(b.x * ov.width, b.y * ov.height, b.w * ov.width, b.h * ov.height);
    }
    if (preview) {
      ctx.fillStyle = "rgba(185, 28, 28, 0.72)";
      ctx.fillRect(preview.x * ov.width, preview.y * ov.height, preview.w * ov.width, preview.h * ov.height);
    }
  }

  async function renderPage() {
    await renderPageToCanvas(jsDoc, pageNum, 1.35, base);
    ov.width = base.width;
    ov.height = base.height;
    label.textContent = `Page ${pageNum} / ${jsDoc.numPages}`;
    drawOverlay();
  }

  function norm(e) {
    const r = ov.getBoundingClientRect();
    return [
      Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
      Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
    ];
  }

  let drag = null;
  ov.addEventListener("pointerdown", (e) => {
    ov.setPointerCapture(e.pointerId);
    const [x, y] = norm(e);
    drag = { sx: x, sy: y, x, y, w: 0, h: 0 };
  });
  ov.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const [x, y] = norm(e);
    drag.x = Math.min(drag.sx, x);
    drag.y = Math.min(drag.sy, y);
    drag.w = Math.abs(x - drag.sx);
    drag.h = Math.abs(y - drag.sy);
    drawOverlay(drag);
  });
  ov.addEventListener("pointerup", () => {
    if (!drag) return;
    if (drag.w > 0.005 && drag.h > 0.005) {
      const list = boxesByPage.get(pageNum) || [];
      list.push({ x: drag.x, y: drag.y, w: drag.w, h: drag.h });
      boxesByPage.set(pageNum, list);
    }
    drag = null;
    drawOverlay();
  });

  wrap.querySelector("#rd-undo").addEventListener("click", () => {
    (boxesByPage.get(pageNum) || []).pop();
    drawOverlay();
  });
  wrap.querySelector("#rd-clear").addEventListener("click", () => {
    boxesByPage.delete(pageNum);
    drawOverlay();
  });
  wrap.querySelector("#rd-prev").addEventListener("click", () => {
    if (pageNum > 1) { pageNum--; renderPage(); }
  });
  wrap.querySelector("#rd-next").addEventListener("click", () => {
    if (jsDoc && pageNum < jsDoc.numPages) { pageNum++; renderPage(); }
  });

  wrap.querySelector("#rd-go").addEventListener("click", async () => {
    if (!current || !jsDoc) return;
    const totalBoxes = [...boxesByPage.values()].reduce((s, a) => s + a.length, 0);
    if (!totalBoxes) return setStatus(statusHost, "Draw at least one redaction box first.", "error");
    const btn = wrap.querySelector("#rd-go");
    btn.disabled = true;
    try {
      const src = await loadPdfLib(current.bytes);
      const out = await PDFDocument.create();
      for (let p = 1; p <= jsDoc.numPages; p++) {
        const boxes = boxesByPage.get(p) || [];
        if (boxes.length) {
          setStatus(statusHost, `Burning permanent redaction on page ${p}…`, "working");
          const { canvas, page } = await renderPageToCanvas(jsDoc, p, 2.0);
          const vp = page.getViewport({ scale: 1 });
          const c = canvas.getContext("2d");
          c.fillStyle = "#000000";
          for (const b of boxes) {
            c.fillRect(b.x * canvas.width, b.y * canvas.height, b.w * canvas.width, b.h * canvas.height);
          }
          const pngBlob = await canvasToBlob(canvas, "image/png", 1);
          const img = await out.embedPng(new Uint8Array(await pngBlob.arrayBuffer()));
          const np = out.addPage([vp.width, vp.height]);
          np.drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
        } else {
          const [cp] = await out.copyPages(src, [p - 1]);
          out.addPage(cp);
        }
      }
      const bytes = await out.save();
      const name = `${fileBaseName(current.name)}-redacted.pdf`;
      downloadPdfBytes(bytes, name);
      setStatus(
        statusHost,
        `Applied ${totalBoxes} permanent redaction(s). Covered text has been completely removed.`,
        "success",
        makeDownloadBtn("Download Again", () => downloadPdfBytes(bytes, name))
      );
    } catch (err) {
      setStatus(statusHost, err.message, "error");
    } finally {
      btn.disabled = false;
    }
  });

  const dropzone = createDropzone({
    title: "Drop a PDF to permanently redact sensitive information",
    onFiles: async ([file]) => {
      try {
        const bytes = await readFileBytes(file);
        jsDoc = await loadPdfJs(bytes);
        current = { name: file.name, bytes };
        pageNum = 1;
        boxesByPage.clear();
        wrap.style.display = "";
        await renderPage();
        setStatus(statusHost, "Click & drag over any confidential area to mark it for permanent removal.", "info");
      } catch (err) {
        setStatus(statusHost, err.message, "error");
      }
    },
  });

  root.append(dropzone, wrap, statusHost);
}

/* ─── PRIVACY & METADATA SCANNER ────────────────────────────────────────── */
export function mountPrivacyScanner(root) {
  let current = null;
  const panel = document.createElement("div");
  panel.style.display = "none";
  const statusHost = document.createElement("div");

  const dropzone = createDropzone({
    title: "Drop a PDF to scan & scrub hidden metadata",
    onFiles: async ([file]) => {
      try {
        const bytes = await readFileBytes(file);
        const doc = await loadPdfLib(bytes);
        current = { name: file.name, bytes };
        const fields = [
          ["Title", "md-title", doc.getTitle() || ""],
          ["Author", "md-author", doc.getAuthor() || ""],
          ["Subject", "md-subject", doc.getSubject() || ""],
          ["Keywords", "md-keywords", doc.getKeywords() || ""],
          ["Creator", "md-creator", doc.getCreator() || ""],
          ["Producer", "md-producer", doc.getProducer() || ""],
        ];
        const leakedCount = fields.filter((f) => f[2]).length;
        const formCount = doc.getForm().getFields().length;
        const raw = new TextDecoder("latin1").decode(bytes);
        const hasXmp = /<x:xmpmeta/i.test(raw);
        const links = (raw.match(/\/URI\s*\(/g) || []).length;

        panel.innerHTML = `
          <div class="stats-grid">
            <div class="stat-box"><div class="stat-label">Populated Tags</div><div class="stat-value" style="color:${leakedCount ? "var(--warn)" : "var(--success)"}">${leakedCount} / 6</div></div>
            <div class="stat-box"><div class="stat-label">XMP Packet</div><div class="stat-value">${hasXmp ? "Found" : "None"}</div></div>
            <div class="stat-box"><div class="stat-label">Form Fields</div><div class="stat-value">${formCount}</div></div>
            <div class="stat-box"><div class="stat-label">External URLs</div><div class="stat-value">${links}</div></div>
          </div>
          <div class="options-grid">
            ${fields.map(([label, id, val]) => `<div class="field"><label for="${id}">${label}</label><input id="${id}" class="input" value="${esc(val)}"></div>`).join("")}
          </div>
          <div class="action-bar">
            <button type="button" class="btn btn-primary btn-lg" id="md-strip">Strip All Metadata & Download</button>
            <button type="button" class="btn btn-secondary" id="md-save">Save Edited Metadata</button>
          </div>
        `;
        panel.style.display = "";

        const writeAndDownload = async (stripAll) => {
          const d = await loadPdfLib(current.bytes);
          if (stripAll) {
            d.setTitle("");
            d.setAuthor("");
            d.setSubject("");
            d.setKeywords([]);
            d.setCreator("");
            d.setProducer("");
            d.setCreationDate(new Date("2000-01-01T00:00:00Z"));
            d.setModificationDate(new Date("2000-01-01T00:00:00Z"));
          } else {
            d.setTitle(panel.querySelector("#md-title").value);
            d.setAuthor(panel.querySelector("#md-author").value);
            d.setSubject(panel.querySelector("#md-subject").value);
            const kw = panel.querySelector("#md-keywords").value.split(",").map((s) => s.trim()).filter(Boolean);
            d.setKeywords(kw);
            d.setCreator(panel.querySelector("#md-creator").value);
            d.setProducer(panel.querySelector("#md-producer").value);
          }
          const out = await d.save();
          const name = `${fileBaseName(current.name)}-${stripAll ? "sanitized" : "metadata"}.pdf`;
          downloadPdfBytes(out, name);
          setStatus(
            statusHost,
            stripAll ? "All metadata tags stripped & wiped." : "Updated metadata saved.",
            "success",
            makeDownloadBtn("Download Again", () => downloadPdfBytes(out, name))
          );
        };

        panel.querySelector("#md-strip").addEventListener("click", () => writeAndDownload(true));
        panel.querySelector("#md-save").addEventListener("click", () => writeAndDownload(false));
        setStatus(statusHost, `Scanned ${file.name} (${leakedCount} populated metadata field(s)).`, "info");
      } catch (err) {
        setStatus(statusHost, err.message, "error");
      }
    },
  });

  root.append(dropzone, panel, statusHost);
}

/* ─── COMPARE PDFs ──────────────────────────────────────────────────────── */
export function mountComparePdfs(root) {
  let docA = null;
  let docB = null;
  let pageNum = 1;
  let maxPages = 1;

  const pickers = document.createElement("div");
  pickers.className = "options-grid";
  const slotA = document.createElement("div");
  const slotB = document.createElement("div");
  pickers.append(slotA, slotB);

  const controls = document.createElement("div");
  controls.style.display = "none";
  controls.innerHTML = `
    <div class="editor-toolbar" style="justify-content:space-between;margin-top:16px">
      <div style="display:flex;gap:8px;align-items:center">
        <button type="button" class="btn btn-sm btn-secondary" id="cm-prev">← Prev</button>
        <span id="cm-label" style="font-size:0.88rem;font-weight:700">Page 1 / 1</span>
        <button type="button" class="btn btn-sm btn-secondary" id="cm-next">Next →</button>
      </div>
      <div style="display:flex;gap:8px;align-items:center">
        <span id="cm-diff-pct" style="font-size:0.86rem;font-weight:700"></span>
        <button type="button" class="btn btn-sm btn-primary" id="cm-export">Export Diff PNG</button>
      </div>
    </div>
    <div class="compare-grid">
      <div class="compare-pane"><h4>Version A (Original)</h4><canvas id="cm-a"></canvas></div>
      <div class="compare-pane"><h4>Version B (Revised)</h4><canvas id="cm-b"></canvas></div>
      <div class="compare-pane"><h4>Pixel Diff Highlight (Red = Changed)</h4><canvas id="cm-diff"></canvas></div>
    </div>
  `;
  const statusHost = document.createElement("div");

  async function renderDiff() {
    if (!docA || !docB) return;
    maxPages = Math.max(docA.numPages, docB.numPages);
    controls.querySelector("#cm-label").textContent = `Page ${pageNum} / ${maxPages}`;
    const cA = controls.querySelector("#cm-a");
    const cB = controls.querySelector("#cm-b");
    const cD = controls.querySelector("#cm-diff");

    if (pageNum <= docA.numPages) await renderPageToCanvas(docA, pageNum, 1.0, cA);
    else { cA.width = 400; cA.height = 520; cA.getContext("2d").fillStyle = "#f1f5f9"; cA.getContext("2d").fillRect(0, 0, 400, 520); }

    if (pageNum <= docB.numPages) await renderPageToCanvas(docB, pageNum, 1.0, cB);
    else { cB.width = 400; cB.height = 520; cB.getContext("2d").fillStyle = "#f1f5f9"; cB.getContext("2d").fillRect(0, 0, 400, 520); }

    const w = Math.max(cA.width, cB.width);
    const h = Math.max(cA.height, cB.height);
    cD.width = w;
    cD.height = h;
    const tmpA = document.createElement("canvas");
    const tmpB = document.createElement("canvas");
    tmpA.width = tmpB.width = w;
    tmpA.height = tmpB.height = h;
    tmpA.getContext("2d").fillStyle = "#fff";
    tmpA.getContext("2d").fillRect(0, 0, w, h);
    tmpB.getContext("2d").fillStyle = "#fff";
    tmpB.getContext("2d").fillRect(0, 0, w, h);
    tmpA.getContext("2d").drawImage(cA, 0, 0);
    tmpB.getContext("2d").drawImage(cB, 0, 0);
    const dA = tmpA.getContext("2d").getImageData(0, 0, w, h).data;
    const dB = tmpB.getContext("2d").getImageData(0, 0, w, h).data;
    const out = cD.getContext("2d").createImageData(w, h);
    let diffCount = 0;
    const total = w * h;
    for (let i = 0; i < dA.length; i += 4) {
      const delta = Math.abs(dA[i] - dB[i]) + Math.abs(dA[i + 1] - dB[i + 1]) + Math.abs(dA[i + 2] - dB[i + 2]);
      if (delta > 36) {
        out.data[i] = 225; out.data[i + 1] = 29; out.data[i + 2] = 72; out.data[i + 3] = 255;
        diffCount++;
      } else {
        const y = Math.round((dB[i] + dB[i + 1] + dB[i + 2]) / 3);
        const soft = Math.round(255 - (255 - y) * 0.25);
        out.data[i] = out.data[i + 1] = out.data[i + 2] = soft; out.data[i + 3] = 255;
      }
    }
    cD.getContext("2d").putImageData(out, 0, 0);
    const pct = ((diffCount / total) * 100).toFixed(2);
    const pctEl = controls.querySelector("#cm-diff-pct");
    pctEl.textContent = diffCount ? `${pct}% pixels changed` : "Identical pixels";
    pctEl.style.color = diffCount ? "var(--danger)" : "var(--success)";
  }

  slotA.appendChild(createDropzone({
    title: "Version A (Original PDF)",
    subtitle: "Drop original file",
    onFiles: async ([file]) => {
      try {
        docA = await loadPdfJs(await readFileBytes(file));
        slotA.querySelector("h3").textContent = `✓ ${file.name} (${docA.numPages}p)`;
        setStatus(statusHost, docB ? "Comparing both PDFs!" : "Great! Now drop Version B on the right.", "info");
        if (docA && docB) { pageNum = 1; controls.style.display = ""; await renderDiff(); }
      } catch (err) {
        setStatus(statusHost, friendlyError(err), "error");
      }
    },
  }));
  slotB.appendChild(createDropzone({
    title: "Version B (Revised PDF)",
    subtitle: "Drop revised file",
    onFiles: async ([file]) => {
      try {
        docB = await loadPdfJs(await readFileBytes(file));
        slotB.querySelector("h3").textContent = `✓ ${file.name} (${docB.numPages}p)`;
        setStatus(statusHost, docA ? "Comparing both PDFs!" : "Great! Now drop Version A on the left.", "info");
        if (docA && docB) { pageNum = 1; controls.style.display = ""; await renderDiff(); }
      } catch (err) {
        setStatus(statusHost, friendlyError(err), "error");
      }
    },
  }));

  controls.querySelector("#cm-prev").addEventListener("click", () => { if (pageNum > 1) { pageNum--; renderDiff(); } });
  controls.querySelector("#cm-next").addEventListener("click", () => { if (pageNum < maxPages) { pageNum++; renderDiff(); } });
  controls.querySelector("#cm-export").addEventListener("click", async () => {
    const blob = await canvasToBlob(controls.querySelector("#cm-diff"), "image/png", 1);
    downloadBlob(blob, `diff-page-${pageNum}.png`);
  });

  root.append(pickers, controls, statusHost);
}
