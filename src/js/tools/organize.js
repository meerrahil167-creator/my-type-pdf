import JSZip from "jszip";
import { degrees } from "@cantoo/pdf-lib";
import {
  PDFDocument,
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
  PAGE_SIZES,
  parsePageRanges,
  parseSplitGroups,
  readFileBytes,
  renderPageToCanvas,
  setStatus,
  toast,
} from "../pdf-core.js";

/* ─── MERGE PDF ─────────────────────────────────────────────────────────── */
export function mountMergePdf(root) {
  const files = []; // { id, name, size, bytes, pageCount }
  let seq = 0;

  const listEl = document.createElement("div");
  listEl.className = "file-list";
  const actions = document.createElement("div");
  actions.className = "action-bar";
  actions.style.display = "none";
  const statusHost = document.createElement("div");

  const mergeBtn = document.createElement("button");
  mergeBtn.className = "btn btn-primary btn-lg";
  mergeBtn.textContent = "Merge PDFs";
  const clearBtn = document.createElement("button");
  clearBtn.className = "btn btn-secondary";
  clearBtn.textContent = "Clear All";
  actions.append(mergeBtn, clearBtn);

  function render() {
    listEl.innerHTML = "";
    actions.style.display = files.length ? "flex" : "none";
    files.forEach((f, idx) => {
      const row = document.createElement("div");
      row.className = "file-row";
      row.draggable = true;
      row.innerHTML = `
        <div class="file-row-info">
          <div class="file-row-name">${idx + 1}. ${esc(f.name)}</div>
          <div class="file-row-meta">${f.pageCount} page${f.pageCount === 1 ? "" : "s"} · ${formatBytes(f.size)}</div>
        </div>
        <div class="file-row-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-act="up" ${idx === 0 ? "disabled" : ""} title="Move up">↑</button>
          <button type="button" class="btn btn-secondary btn-sm" data-act="down" ${idx === files.length - 1 ? "disabled" : ""} title="Move down">↓</button>
          <button type="button" class="btn btn-secondary btn-sm" data-act="del" title="Remove">✕</button>
        </div>
      `;
      row.querySelector('[data-act="up"]').addEventListener("click", () => {
        [files[idx - 1], files[idx]] = [files[idx], files[idx - 1]];
        render();
      });
      row.querySelector('[data-act="down"]').addEventListener("click", () => {
        [files[idx], files[idx + 1]] = [files[idx + 1], files[idx]];
        render();
      });
      row.querySelector('[data-act="del"]').addEventListener("click", () => {
        files.splice(idx, 1);
        render();
      });
      row.addEventListener("dragstart", (e) => e.dataTransfer.setData("text/plain", String(idx)));
      row.addEventListener("dragover", (e) => e.preventDefault());
      row.addEventListener("drop", (e) => {
        e.preventDefault();
        const from = parseInt(e.dataTransfer.getData("text/plain"), 10);
        if (Number.isInteger(from) && from !== idx) {
          const [moved] = files.splice(from, 1);
          files.splice(idx, 0, moved);
          render();
        }
      });
      listEl.appendChild(row);
    });
  }

  const dropzone = createDropzone({
    multiple: true,
    title: "Drop 2 or more PDF files to merge",
    subtitle: "Drag rows afterwards to reorder. Processed locally in your browser.",
    onFiles: async (incoming) => {
      setStatus(statusHost, "Reading PDF files…", "working");
      let added = 0;
      for (const file of incoming) {
        try {
          const bytes = await readFileBytes(file);
          const doc = await loadPdfLib(bytes);
          files.push({ id: ++seq, name: file.name, size: file.size, bytes, pageCount: doc.getPageCount() });
          added++;
        } catch (err) {
          toast(`Skipped ${file.name}: ${err.message || "invalid or encrypted PDF"}`);
        }
      }
      render();
      setStatus(statusHost, added ? `Ready — ${files.length} file(s) loaded (${files.reduce((a, b) => a + b.pageCount, 0)} total pages).` : "", "info");
    },
  });

  clearBtn.addEventListener("click", () => {
    files.length = 0;
    render();
    setStatus(statusHost, "");
  });

  mergeBtn.addEventListener("click", async () => {
    if (files.length < 2) {
      setStatus(statusHost, "Add at least 2 PDF files to merge.", "error");
      return;
    }
    mergeBtn.disabled = true;
    setStatus(statusHost, "Merging pages locally…", "working");
    try {
      const merged = await PDFDocument.create();
      for (const f of files) {
        const src = await loadPdfLib(f.bytes);
        const copied = await merged.copyPages(src, src.getPageIndices());
        copied.forEach((p) => merged.addPage(p));
      }
      merged.setTitle("Merged PDF — My Type PDF");
      const out = await merged.save();
      const name = `${fileBaseName(files[0].name)}-merged.pdf`;
      downloadPdfBytes(out, name);
      setStatus(
        statusHost,
        `Merged ${files.length} PDFs (${merged.getPageCount()} pages, ${formatBytes(out.length)}).`,
        "success",
        makeDownloadBtn("Download Again", () => downloadPdfBytes(out, name))
      );
    } catch (err) {
      setStatus(statusHost, `Merge failed: ${err.message}`, "error");
    } finally {
      mergeBtn.disabled = false;
    }
  });

  root.append(dropzone, listEl, actions, statusHost);
}

/* ─── SPLIT PDF ─────────────────────────────────────────────────────────── */
export function mountSplitPdf(root) {
  let current = null; // { name, bytes, pageCount }
  const controls = document.createElement("div");
  controls.style.display = "none";
  const statusHost = document.createElement("div");

  controls.innerHTML = `
    <div class="file-list"><div class="file-row"><div class="file-row-info"><div class="file-row-name" data-fname></div><div class="file-row-meta" data-fmeta></div></div></div></div>
    <div class="options-grid">
      <div class="field">
        <label for="split-mode">Split Mode</label>
        <select id="split-mode" class="select">
          <option value="single">Every page into its own PDF</option>
          <option value="chunk">Fixed chunk size (every N pages)</option>
          <option value="ranges">Custom page ranges (e.g. 1-3, 4-6, 7)</option>
        </select>
      </div>
      <div class="field" id="split-chunk-wrap" style="display:none">
        <label for="split-chunk">Pages per file</label>
        <input id="split-chunk" type="number" min="1" value="2" class="input">
      </div>
      <div class="field" id="split-ranges-wrap" style="display:none">
        <label for="split-ranges">Ranges (comma-separated)</label>
        <input id="split-ranges" type="text" placeholder="1-3, 4-6, 7" class="input">
      </div>
    </div>
    <div class="action-bar">
      <button type="button" class="btn btn-primary btn-lg" id="split-go">Split & Download ZIP</button>
    </div>
  `;

  const modeEl = controls.querySelector("#split-mode");
  const chunkWrap = controls.querySelector("#split-chunk-wrap");
  const rangesWrap = controls.querySelector("#split-ranges-wrap");
  modeEl.addEventListener("change", () => {
    chunkWrap.style.display = modeEl.value === "chunk" ? "" : "none";
    rangesWrap.style.display = modeEl.value === "ranges" ? "" : "none";
  });

  const dropzone = createDropzone({
    title: "Drop a PDF file to split",
    onFiles: async ([file]) => {
      try {
        const bytes = await readFileBytes(file);
        const doc = await loadPdfLib(bytes);
        current = { name: file.name, bytes, pageCount: doc.getPageCount() };
        controls.querySelector("[data-fname]").textContent = file.name;
        controls.querySelector("[data-fmeta]").textContent = `${current.pageCount} pages · ${formatBytes(file.size)}`;
        controls.querySelector("#split-ranges").value = `1-${Math.min(2, current.pageCount)}`;
        controls.style.display = "";
        setStatus(statusHost, "");
      } catch (err) {
        setStatus(statusHost, `Could not open PDF: ${err.message}`, "error");
      }
    },
  });

  controls.querySelector("#split-go").addEventListener("click", async () => {
    if (!current) return;
    const btn = controls.querySelector("#split-go");
    btn.disabled = true;
    setStatus(statusHost, "Splitting PDF pages…", "working");
    try {
      const src = await loadPdfLib(current.bytes);
      const total = src.getPageCount();
      let groups = [];
      if (modeEl.value === "single") {
        groups = Array.from({ length: total }, (_, i) => [i]);
      } else if (modeEl.value === "chunk") {
        const n = Math.max(1, parseInt(controls.querySelector("#split-chunk").value, 10) || 1);
        for (let i = 0; i < total; i += n) {
          const g = [];
          for (let j = i; j < Math.min(total, i + n); j++) g.push(j);
          groups.push(g);
        }
      } else {
        groups = parseSplitGroups(controls.querySelector("#split-ranges").value, total);
      }

      const zip = new JSZip();
      const base = fileBaseName(current.name);
      for (let i = 0; i < groups.length; i++) {
        const outDoc = await PDFDocument.create();
        const copied = await outDoc.copyPages(src, groups[i]);
        copied.forEach((p) => outDoc.addPage(p));
        const pdfBytes = await outDoc.save();
        const label = groups[i].length === 1 ? `page-${groups[i][0] + 1}` : `pages-${groups[i][0] + 1}-to-${groups[i][groups[i].length - 1] + 1}`;
        zip.file(`${base}-${String(i + 1).padStart(2, "0")}-${label}.pdf`, pdfBytes);
      }
      const zipBlob = await zip.generateAsync({ type: "blob" });
      const zipName = `${base}-split.zip`;
      downloadBlob(zipBlob, zipName);
      setStatus(
        statusHost,
        `Created ${groups.length} PDF files inside ${zipName} (${formatBytes(zipBlob.size)}).`,
        "success",
        makeDownloadBtn("Download ZIP Again", () => downloadBlob(zipBlob, zipName))
      );
    } catch (err) {
      setStatus(statusHost, err.message, "error");
    } finally {
      btn.disabled = false;
    }
  });

  root.append(dropzone, controls, statusHost);
}

/* ─── ORGANIZE PAGES (Visual reorder / rotate / duplicate / delete) ────── */
export function mountOrganizePages(root) {
  let current = null;
  let items = []; // { origIndex, rotation, thumbUrl }
  const grid = document.createElement("div");
  grid.className = "thumb-grid";
  const actions = document.createElement("div");
  actions.className = "action-bar";
  actions.style.display = "none";
  const statusHost = document.createElement("div");

  const saveBtn = document.createElement("button");
  saveBtn.className = "btn btn-primary btn-lg";
  saveBtn.textContent = "Save Organized PDF";
  const resetBtn = document.createElement("button");
  resetBtn.className = "btn btn-secondary";
  resetBtn.textContent = "Reset Order";
  actions.append(saveBtn, resetBtn);

  let initialSnapshot = [];

  function renderGrid() {
    grid.innerHTML = "";
    items.forEach((item, idx) => {
      const card = document.createElement("div");
      card.className = "thumb-card";
      card.draggable = true;
      card.innerHTML = `
        <div class="thumb-preview">
          <img src="${item.thumbUrl}" alt="Page ${item.origIndex + 1}" style="transform: rotate(${item.rotation}deg)">
        </div>
        <div class="thumb-footer">
          <span>#${idx + 1}</span>
          <span style="color:var(--text-faint)">orig ${item.origIndex + 1}</span>
        </div>
        <div class="thumb-btns">
          <button type="button" data-act="left" title="Move left" ${idx === 0 ? "disabled" : ""}>←</button>
          <button type="button" data-act="rot" title="Rotate 90°">↻</button>
          <button type="button" data-act="dup" title="Duplicate">+</button>
          <button type="button" data-act="del" title="Delete">✕</button>
          <button type="button" data-act="right" title="Move right" ${idx === items.length - 1 ? "disabled" : ""}>→</button>
        </div>
      `;
      card.querySelector('[data-act="left"]').addEventListener("click", () => {
        [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]];
        renderGrid();
      });
      card.querySelector('[data-act="right"]').addEventListener("click", () => {
        [items[idx], items[idx + 1]] = [items[idx + 1], items[idx]];
        renderGrid();
      });
      card.querySelector('[data-act="rot"]').addEventListener("click", () => {
        item.rotation = (item.rotation + 90) % 360;
        renderGrid();
      });
      card.querySelector('[data-act="dup"]').addEventListener("click", () => {
        items.splice(idx + 1, 0, { ...item });
        renderGrid();
      });
      card.querySelector('[data-act="del"]').addEventListener("click", () => {
        if (items.length <= 1) {
          toast("Keep at least one page.");
          return;
        }
        items.splice(idx, 1);
        renderGrid();
      });
      card.addEventListener("dragstart", (e) => e.dataTransfer.setData("text/plain", String(idx)));
      card.addEventListener("dragover", (e) => e.preventDefault());
      card.addEventListener("drop", (e) => {
        e.preventDefault();
        const from = parseInt(e.dataTransfer.getData("text/plain"), 10);
        if (Number.isInteger(from) && from !== idx) {
          const [moved] = items.splice(from, 1);
          items.splice(idx, 0, moved);
          renderGrid();
        }
      });
      grid.appendChild(card);
    });
  }

  const dropzone = createDropzone({
    title: "Drop a PDF to visually organize pages",
    subtitle: "Drag thumbnails to reorder, rotate 90°, duplicate, or delete.",
    onFiles: async ([file]) => {
      setStatus(statusHost, "Rendering page thumbnails…", "working");
      try {
        const bytes = await readFileBytes(file);
        const jsDoc = await loadPdfJs(bytes);
        current = { name: file.name, bytes };
        items = [];
        const maxThumbs = jsDoc.numPages;
        for (let p = 1; p <= maxThumbs; p++) {
          const { canvas } = await renderPageToCanvas(jsDoc, p, 0.45);
          items.push({ origIndex: p - 1, rotation: 0, thumbUrl: canvas.toDataURL("image/jpeg", 0.72) });
        }
        initialSnapshot = items.map((x) => ({ ...x }));
        actions.style.display = "flex";
        renderGrid();
        setStatus(statusHost, `Loaded ${items.length} page(s). Drag or use controls to arrange.`, "info");
      } catch (err) {
        setStatus(statusHost, `Failed to load PDF: ${err.message}`, "error");
      }
    },
  });

  resetBtn.addEventListener("click", () => {
    items = initialSnapshot.map((x) => ({ ...x }));
    renderGrid();
  });

  saveBtn.addEventListener("click", async () => {
    if (!current || !items.length) return;
    saveBtn.disabled = true;
    setStatus(statusHost, "Rebuilding PDF…", "working");
    try {
      const src = await loadPdfLib(current.bytes);
      const out = await PDFDocument.create();
      for (const it of items) {
        const [page] = await out.copyPages(src, [it.origIndex]);
        if (it.rotation) {
          const base = page.getRotation().angle || 0;
          page.setRotation(degrees((base + it.rotation) % 360));
        }
        out.addPage(page);
      }
      const outBytes = await out.save();
      const name = `${fileBaseName(current.name)}-organized.pdf`;
      downloadPdfBytes(outBytes, name);
      setStatus(
        statusHost,
        `Saved ${items.length} organized page(s) (${formatBytes(outBytes.length)}).`,
        "success",
        makeDownloadBtn("Download Again", () => downloadPdfBytes(outBytes, name))
      );
    } catch (err) {
      setStatus(statusHost, err.message, "error");
    } finally {
      saveBtn.disabled = false;
    }
  });

  root.append(dropzone, grid, actions, statusHost);
}

/* ─── ROTATE PDF ────────────────────────────────────────────────────────── */
export function mountRotatePdf(root) {
  let current = null;
  const controls = document.createElement("div");
  controls.style.display = "none";
  const statusHost = document.createElement("div");

  controls.innerHTML = `
    <div class="file-list"><div class="file-row"><div class="file-row-info"><div class="file-row-name" data-fname></div><div class="file-row-meta" data-fmeta></div></div></div></div>
    <div class="options-grid">
      <div class="field">
        <label for="rot-angle">Rotation Angle</label>
        <select id="rot-angle" class="select">
          <option value="90">90° Clockwise</option>
          <option value="180">180° Upside Down</option>
          <option value="270">90° Counter-Clockwise (270°)</option>
        </select>
      </div>
      <div class="field">
        <label for="rot-pages">Pages (blank = all pages)</label>
        <input id="rot-pages" type="text" placeholder="e.g. 1-3, 5" class="input">
      </div>
    </div>
    <div class="action-bar">
      <button type="button" class="btn btn-primary btn-lg" id="rot-go">Rotate & Download</button>
    </div>
  `;

  const dropzone = createDropzone({
    title: "Drop a PDF file to rotate",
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
        setStatus(statusHost, friendlyError(err), "error");
      }
    },
  });

  controls.querySelector("#rot-go").addEventListener("click", async () => {
    if (!current) return;
    setStatus(statusHost, "Rotating pages…", "working");
    try {
      const doc = await loadPdfLib(current.bytes);
      const angle = parseInt(controls.querySelector("#rot-angle").value, 10);
      const rangeInput = controls.querySelector("#rot-pages").value.trim();
      const target = rangeInput ? parsePageRanges(rangeInput, doc.getPageCount()) : doc.getPageIndices();
      target.forEach((idx) => {
        const page = doc.getPage(idx);
        page.setRotation(degrees(((page.getRotation().angle || 0) + angle) % 360));
      });
      const out = await doc.save();
      const name = `${fileBaseName(current.name)}-rotated.pdf`;
      downloadPdfBytes(out, name);
      setStatus(
        statusHost,
        `Rotated ${target.length} page(s) by ${angle}° (${formatBytes(out.length)}).`,
        "success",
        makeDownloadBtn("Download Again", () => downloadPdfBytes(out, name))
      );
    } catch (err) {
      setStatus(statusHost, err.message, "error");
    }
  });

  root.append(dropzone, controls, statusHost);
}

/* ─── DELETE / EXTRACT PAGES (shared visual selector) ─────────────────── */
function mountPagePickerTool(root, mode /* 'delete' | 'extract' */) {
  const isDelete = mode === "delete";
  let current = null;
  let selected = new Set();

  const bar = document.createElement("div");
  bar.style.display = "none";
  bar.innerHTML = `
    <div class="options-grid">
      <div class="field">
        <label for="pk-range">${isDelete ? "Pages to DELETE (click cards or type)" : "Pages to EXTRACT (click cards or type)"}</label>
        <input id="pk-range" type="text" class="input" placeholder="e.g. 1, 3-5">
      </div>
    </div>
  `;
  const rangeInput = bar.querySelector("#pk-range");
  const grid = document.createElement("div");
  grid.className = "thumb-grid";
  const actions = document.createElement("div");
  actions.className = "action-bar";
  actions.style.display = "none";
  const goBtn = document.createElement("button");
  goBtn.className = isDelete ? "btn btn-danger btn-lg" : "btn btn-primary btn-lg";
  goBtn.textContent = isDelete ? "Remove Selected Pages" : "Extract Selected Pages";
  const clearBtn = document.createElement("button");
  clearBtn.className = "btn btn-secondary";
  clearBtn.textContent = "Clear Selection";
  actions.append(goBtn, clearBtn);
  const statusHost = document.createElement("div");

  function syncRangeText() {
    const arr = [...selected].sort((a, b) => a - b).map((x) => x + 1);
    rangeInput.value = arr.join(", ");
    grid.querySelectorAll(".thumb-card").forEach((c) => {
      const i = parseInt(c.dataset.idx, 10);
      c.classList.toggle(isDelete ? "marked-delete" : "selected", selected.has(i));
    });
  }

  rangeInput.addEventListener("input", () => {
    if (!current) return;
    try {
      const idxs = parsePageRanges(rangeInput.value, current.pageCount);
      selected = new Set(idxs);
      grid.querySelectorAll(".thumb-card").forEach((c) => {
        const i = parseInt(c.dataset.idx, 10);
        c.classList.toggle(isDelete ? "marked-delete" : "selected", selected.has(i));
      });
    } catch {
      /* wait until user finishes typing */
    }
  });

  clearBtn.addEventListener("click", () => {
    selected.clear();
    syncRangeText();
  });

  const dropzone = createDropzone({
    title: isDelete ? "Drop a PDF to delete unwanted pages" : "Drop a PDF to extract specific pages",
    onFiles: async ([file]) => {
      setStatus(statusHost, "Loading page previews…", "working");
      try {
        const bytes = await readFileBytes(file);
        const jsDoc = await loadPdfJs(bytes);
        current = { name: file.name, bytes, pageCount: jsDoc.numPages };
        selected.clear();
        grid.innerHTML = "";
        for (let p = 1; p <= jsDoc.numPages; p++) {
          const { canvas } = await renderPageToCanvas(jsDoc, p, 0.4);
          const card = document.createElement("div");
          card.className = "thumb-card";
          card.dataset.idx = String(p - 1);
          card.innerHTML = `
            <div class="thumb-preview"><img src="${canvas.toDataURL("image/jpeg", 0.72)}" alt="Page ${p}"></div>
            <div class="thumb-footer"><span>Page ${p}</span><span>${isDelete ? "Click to mark" : "Click to pick"}</span></div>
          `;
          card.addEventListener("click", () => {
            const idx = p - 1;
            if (selected.has(idx)) selected.delete(idx);
            else selected.add(idx);
            syncRangeText();
          });
          grid.appendChild(card);
        }
        bar.style.display = "";
        actions.style.display = "flex";
        syncRangeText();
        setStatus(statusHost, `Loaded ${current.pageCount} pages. Select pages below.`, "info");
      } catch (err) {
        setStatus(statusHost, friendlyError(err), "error");
      }
    },
  });

  goBtn.addEventListener("click", async () => {
    if (!current) return;
    if (!selected.size) {
      setStatus(statusHost, `Select at least one page to ${isDelete ? "delete" : "extract"}.`, "error");
      return;
    }
    const keep = isDelete
      ? Array.from({ length: current.pageCount }, (_, i) => i).filter((i) => !selected.has(i))
      : [...selected].sort((a, b) => a - b);
    if (!keep.length) {
      setStatus(statusHost, "You cannot delete every page from a PDF.", "error");
      return;
    }
    goBtn.disabled = true;
    setStatus(statusHost, "Generating updated PDF…", "working");
    try {
      const src = await loadPdfLib(current.bytes);
      const out = await PDFDocument.create();
      const copied = await out.copyPages(src, keep);
      copied.forEach((p) => out.addPage(p));
      const outBytes = await out.save();
      const name = `${fileBaseName(current.name)}-${isDelete ? "cleaned" : "extracted"}.pdf`;
      downloadPdfBytes(outBytes, name);
      setStatus(
        statusHost,
        `Saved ${keep.length} page(s) (${formatBytes(outBytes.length)}).`,
        "success",
        makeDownloadBtn("Download Again", () => downloadPdfBytes(outBytes, name))
      );
    } catch (err) {
      setStatus(statusHost, err.message, "error");
    } finally {
      goBtn.disabled = false;
    }
  });

  root.append(dropzone, bar, grid, actions, statusHost);
}

export const mountDeletePages = (root) => mountPagePickerTool(root, "delete");
export const mountExtractPages = (root) => mountPagePickerTool(root, "extract");

/* ─── CROP & RESIZE PDF ─────────────────────────────────────────────────── */
export function mountCropResizePdf(root) {
  let current = null;
  const controls = document.createElement("div");
  controls.style.display = "none";
  const statusHost = document.createElement("div");

  controls.innerHTML = `
    <div class="file-list"><div class="file-row"><div class="file-row-info"><div class="file-row-name" data-fname></div><div class="file-row-meta" data-fmeta></div></div></div></div>
    <div class="options-grid">
      <div class="field">
        <label for="cr-mode">Mode</label>
        <select id="cr-mode" class="select">
          <option value="resize">Resize pages to standard format</option>
          <option value="crop">Crop margins (in points — 72 pt = 1 inch)</option>
        </select>
      </div>
      <div class="field" data-resize>
        <label for="cr-size">Target Page Size</label>
        <select id="cr-size" class="select">
          <option value="A4">A4 (210 × 297 mm)</option>
          <option value="Letter">US Letter (8.5 × 11 in)</option>
          <option value="Legal">US Legal (8.5 × 14 in)</option>
          <option value="A3">A3 (297 × 420 mm)</option>
          <option value="A5">A5 (148 × 210 mm)</option>
        </select>
      </div>
      <div class="field" data-crop style="display:none"><label>Top (pt)</label><input id="cr-top" type="number" min="0" value="24" class="input"></div>
      <div class="field" data-crop style="display:none"><label>Right (pt)</label><input id="cr-right" type="number" min="0" value="24" class="input"></div>
      <div class="field" data-crop style="display:none"><label>Bottom (pt)</label><input id="cr-bottom" type="number" min="0" value="24" class="input"></div>
      <div class="field" data-crop style="display:none"><label>Left (pt)</label><input id="cr-left" type="number" min="0" value="24" class="input"></div>
    </div>
    <div class="action-bar">
      <button type="button" class="btn btn-primary btn-lg" id="cr-go">Apply & Download</button>
    </div>
  `;

  const modeEl = controls.querySelector("#cr-mode");
  modeEl.addEventListener("change", () => {
    const isCrop = modeEl.value === "crop";
    controls.querySelectorAll("[data-crop]").forEach((el) => (el.style.display = isCrop ? "" : "none"));
    controls.querySelectorAll("[data-resize]").forEach((el) => (el.style.display = isCrop ? "none" : ""));
  });

  const dropzone = createDropzone({
    title: "Drop a PDF to crop margins or resize pages",
    onFiles: async ([file]) => {
      try {
        const bytes = await readFileBytes(file);
        const doc = await loadPdfLib(bytes);
        const first = doc.getPage(0).getSize();
        current = { name: file.name, bytes, pageCount: doc.getPageCount() };
        controls.querySelector("[data-fname]").textContent = file.name;
        controls.querySelector("[data-fmeta]").textContent = `${current.pageCount} pages · Page 1: ${Math.round(first.width)}×${Math.round(first.height)} pt`;
        controls.style.display = "";
        setStatus(statusHost, "");
      } catch (err) {
        setStatus(statusHost, friendlyError(err), "error");
      }
    },
  });

  controls.querySelector("#cr-go").addEventListener("click", async () => {
    if (!current) return;
    setStatus(statusHost, "Processing pages…", "working");
    try {
      const src = await loadPdfLib(current.bytes);
      let outBytes;
      if (modeEl.value === "crop") {
        const t = Math.max(0, Number(controls.querySelector("#cr-top").value) || 0);
        const r = Math.max(0, Number(controls.querySelector("#cr-right").value) || 0);
        const b = Math.max(0, Number(controls.querySelector("#cr-bottom").value) || 0);
        const l = Math.max(0, Number(controls.querySelector("#cr-left").value) || 0);
        for (const p of src.getPages()) {
          const { width, height } = p.getSize();
          if (l + r >= width - 20 || t + b >= height - 20) {
            throw new Error(`Crop values are too big for this page (${Math.round(width)}×${Math.round(height)} pt). Try smaller numbers.`);
          }
          const nw = width - l - r;
          const nh = height - t - b;
          p.setCropBox(l, b, nw, nh);
          p.setMediaBox(l, b, nw, nh);
        }
        outBytes = await src.save();
      } else {
        const [tw, th] = PAGE_SIZES[controls.querySelector("#cr-size").value] || PAGE_SIZES.A4;
        const out = await PDFDocument.create();
        const embeddedPages = await out.embedPdf(src, src.getPageIndices());
        for (const ep of embeddedPages) {
          const landscape = ep.width > ep.height;
          const pw = landscape ? Math.max(tw, th) : Math.min(tw, th);
          const ph = landscape ? Math.min(tw, th) : Math.max(tw, th);
          const scale = Math.min(pw / ep.width, ph / ep.height);
          const dw = ep.width * scale;
          const dh = ep.height * scale;
          const page = out.addPage([pw, ph]);
          page.drawPage(ep, { x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh });
        }
        outBytes = await out.save();
      }
      const name = `${fileBaseName(current.name)}-${modeEl.value}.pdf`;
      downloadPdfBytes(outBytes, name);
      setStatus(
        statusHost,
        `Done — saved ${name} (${formatBytes(outBytes.length)}).`,
        "success",
        makeDownloadBtn("Download Again", () => downloadPdfBytes(outBytes, name))
      );
    } catch (err) {
      setStatus(statusHost, err.message, "error");
    }
  });

  root.append(dropzone, controls, statusHost);
}
