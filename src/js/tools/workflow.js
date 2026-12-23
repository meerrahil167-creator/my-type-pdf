import { StandardFonts, degrees } from "@cantoo/pdf-lib";
import {
  createDropzone,
  downloadPdfBytes,
  esc,
  fileBaseName,
  formatBytes,
  friendlyError,
  loadPdfLib,
  makeDownloadBtn,
  readFileBytes,
  rgb,
  safePdfText,
  setStatus,
} from "../pdf-core.js";
import { rasterizePdfToBytes } from "./optimize.js";

const STEP_DEFS = {
  rotate: { label: "Rotate Pages", defaults: { angle: 90 } },
  stripMetadata: { label: "Strip Hidden Metadata", defaults: {} },
  flatten: { label: "Flatten Form Fields", defaults: {} },
  watermark: { label: "Stamp Watermark", defaults: { text: "CONFIDENTIAL", opacity: 0.2 } },
  pageNumbers: { label: "Add Page Numbers", defaults: { format: "Page {n} of {total}" } },
  compress: { label: "Compress PDF", defaults: { preset: "balanced" } },
  encrypt: { label: "Encrypt (AES-256)", defaults: { password: "" } },
};

const PRESETS = {
  email: [
    { type: "stripMetadata", opts: {} },
    { type: "pageNumbers", opts: { format: "Page {n} of {total}" } },
    { type: "compress", opts: { preset: "balanced" } },
  ],
  confidential: [
    { type: "watermark", opts: { text: "CONFIDENTIAL", opacity: 0.22 } },
    { type: "stripMetadata", opts: {} },
    { type: "flatten", opts: {} },
    { type: "encrypt", opts: { password: "" } },
  ],
  clean: [
    { type: "rotate", opts: { angle: 90 } },
    { type: "flatten", opts: {} },
    { type: "pageNumbers", opts: { format: "{n}" } },
  ],
};

export function mountWorkflow(root) {
  let current = null;
  let steps = PRESETS.email.map((s) => ({ type: s.type, opts: { ...s.opts } }));

  const ui = document.createElement("div");
  const listEl = document.createElement("div");
  listEl.className = "workflow-steps";
  const statusHost = document.createElement("div");

  ui.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:18px 0 12px">
      <strong style="font-size:0.85rem;color:var(--text-muted)">Presets:</strong>
      <button type="button" class="btn btn-sm btn-secondary" data-preset="email">Email Ready</button>
      <button type="button" class="btn btn-sm btn-secondary" data-preset="confidential">Confidential Share</button>
      <button type="button" class="btn btn-sm btn-secondary" data-preset="clean">Print Prep</button>
      <span style="flex:1"></span>
      <select id="wf-add-type" class="select" style="width:auto;padding:6px 10px;font-size:0.84rem">
        ${Object.entries(STEP_DEFS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}
      </select>
      <button type="button" class="btn btn-sm btn-secondary" id="wf-add">+ Add Step</button>
    </div>
  `;

  const actionBar = document.createElement("div");
  actionBar.className = "action-bar";
  actionBar.innerHTML = `<button type="button" class="btn btn-primary btn-lg" id="wf-run">Run Workflow Pipeline</button>`;

  function renderSteps() {
    listEl.innerHTML = "";
    steps.forEach((step, idx) => {
      const def = STEP_DEFS[step.type];
      const box = document.createElement("div");
      box.className = "workflow-step";
      let extra = "";
      if (step.type === "rotate") {
        extra = `<select class="select" data-k="angle" style="max-width:200px">
          <option value="90" ${step.opts.angle === 90 ? "selected" : ""}>90° Clockwise</option>
          <option value="180" ${step.opts.angle === 180 ? "selected" : ""}>180°</option>
          <option value="270" ${step.opts.angle === 270 ? "selected" : ""}>270° (CCW)</option>
        </select>`;
      } else if (step.type === "watermark") {
        extra = `<div class="options-grid" style="margin:0">
          <input class="input" data-k="text" value="${esc(step.opts.text)}" placeholder="Watermark text">
          <input class="input" data-k="opacity" type="number" min="0.05" max="1" step="0.05" value="${step.opts.opacity}">
        </div>`;
      } else if (step.type === "pageNumbers") {
        extra = `<input class="input" data-k="format" value="${esc(step.opts.format)}" style="max-width:260px" placeholder="Page {n} of {total}">`;
      } else if (step.type === "compress") {
        extra = `<select class="select" data-k="preset" style="max-width:220px">
          <option value="light" ${step.opts.preset === "light" ? "selected" : ""}>Light (1.5× / q0.8)</option>
          <option value="balanced" ${step.opts.preset === "balanced" ? "selected" : ""}>Balanced (1.2× / q0.62)</option>
          <option value="max" ${step.opts.preset === "max" ? "selected" : ""}>Max Shrink (0.9× / q0.42)</option>
        </select>`;
      } else if (step.type === "encrypt") {
        extra = `<input class="input" data-k="password" type="password" value="${esc(step.opts.password)}" placeholder="Password for AES-256 lock" style="max-width:280px">`;
      } else {
        extra = `<span style="font-size:0.84rem;color:var(--text-faint)">No additional options needed.</span>`;
      }
      box.innerHTML = `
        <div class="workflow-step-head">
          <div style="display:flex;align-items:center;gap:10px"><span class="step-num">${idx + 1}</span><strong>${def.label}</strong></div>
          <div style="display:flex;gap:5px">
            <button type="button" class="btn btn-secondary btn-sm" data-mv="up" ${idx === 0 ? "disabled" : ""}>↑</button>
            <button type="button" class="btn btn-secondary btn-sm" data-mv="down" ${idx === steps.length - 1 ? "disabled" : ""}>↓</button>
            <button type="button" class="btn btn-secondary btn-sm" data-mv="del">✕</button>
          </div>
        </div>
        ${extra}
      `;
      box.querySelector('[data-mv="up"]').addEventListener("click", () => { [steps[idx - 1], steps[idx]] = [steps[idx], steps[idx - 1]]; renderSteps(); });
      box.querySelector('[data-mv="down"]').addEventListener("click", () => { [steps[idx], steps[idx + 1]] = [steps[idx + 1], steps[idx]]; renderSteps(); });
      box.querySelector('[data-mv="del"]').addEventListener("click", () => { steps.splice(idx, 1); renderSteps(); });
      box.querySelectorAll("[data-k]").forEach((inp) => {
        inp.addEventListener("input", () => {
          const k = inp.dataset.k;
          step.opts[k] = k === "angle" || k === "opacity" ? Number(inp.value) : inp.value;
        });
      });
      listEl.appendChild(box);
    });
  }

  ui.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      steps = PRESETS[btn.dataset.preset].map((s) => ({ type: s.type, opts: { ...s.opts } }));
      renderSteps();
    });
  });
  ui.querySelector("#wf-add").addEventListener("click", () => {
    const type = ui.querySelector("#wf-add-type").value;
    steps.push({ type, opts: { ...STEP_DEFS[type].defaults } });
    renderSteps();
  });

  const dropzone = createDropzone({
    title: "Drop a PDF to run through your custom workflow pipeline",
    onFiles: async ([file]) => {
      try {
        const bytes = await readFileBytes(file);
        await loadPdfLib(bytes);
        current = { name: file.name, bytes, size: file.size };
        setStatus(statusHost, `Loaded ${file.name} (${formatBytes(file.size)}). Pick a preset or edit steps below, then click Run!`, "info");
      } catch (err) {
        setStatus(statusHost, friendlyError(err), "error");
      }
    },
  });

  actionBar.querySelector("#wf-run").addEventListener("click", async () => {
    if (!current) return setStatus(statusHost, "Drop a PDF file first.", "error");
    if (!steps.length) return setStatus(statusHost, "Add at least one workflow step.", "error");
    const btn = actionBar.querySelector("#wf-run");
    btn.disabled = true;
    try {
      let bytes = current.bytes.slice();
      for (let i = 0; i < steps.length; i++) {
        const s = steps[i];
        setStatus(statusHost, `Running step ${i + 1}/${steps.length}: ${STEP_DEFS[s.type].label}…`, "working");
        if (s.type === "compress") {
          const cfg = {
            light: { scale: 1.5, quality: 0.8 },
            balanced: { scale: 1.2, quality: 0.62 },
            max: { scale: 0.9, quality: 0.42 },
          }[s.opts.preset] || { scale: 1.2, quality: 0.62 };
          bytes = await rasterizePdfToBytes(bytes, cfg);
          continue;
        }
        const doc = await loadPdfLib(bytes);
        if (s.type === "rotate") {
          const ang = Number(s.opts.angle) || 90;
          doc.getPages().forEach((p) => p.setRotation(degrees(((p.getRotation().angle || 0) + ang) % 360)));
        } else if (s.type === "stripMetadata") {
          doc.setTitle(""); doc.setAuthor(""); doc.setSubject(""); doc.setKeywords([]); doc.setCreator(""); doc.setProducer("");
        } else if (s.type === "flatten") {
          doc.getForm().flatten();
        } else if (s.type === "watermark") {
          const font = await doc.embedFont(StandardFonts.HelveticaBold);
          const txt = safePdfText(s.opts.text || "CONFIDENTIAL");
          const op = Math.min(1, Math.max(0.05, Number(s.opts.opacity) || 0.2));
          doc.getPages().forEach((p) => {
            const { width, height } = p.getSize();
            const tw = font.widthOfTextAtSize(txt, 46);
            p.drawText(txt, { x: Math.max(12, (width - tw * 0.7) / 2), y: height / 2, size: 46, font, color: rgb(0.85, 0.15, 0.15), opacity: op, rotate: degrees(45) });
          });
        } else if (s.type === "pageNumbers") {
          const font = await doc.embedFont(StandardFonts.Helvetica);
          const fmt = String(s.opts.format || "Page {n} of {total}");
          const pages = doc.getPages();
          pages.forEach((p, idx) => {
            const label = fmt.replace("{n}", String(idx + 1)).replace("{total}", String(pages.length));
            const tw = font.widthOfTextAtSize(label, 9.5);
            p.drawText(label, { x: (p.getSize().width - tw) / 2, y: 20, size: 9.5, font, color: rgb(0.28, 0.33, 0.4) });
          });
        } else if (s.type === "encrypt") {
          const pw = String(s.opts.password || "");
          if (!pw) throw new Error("Enter a password inside the Encrypt step (or remove that step).");
          doc.encrypt({ userPassword: pw, ownerPassword: pw, algorithm: "AES-256" });
        }
        bytes = await doc.save();
      }
      const name = `${fileBaseName(current.name)}-workflow.pdf`;
      downloadPdfBytes(bytes, name);
      setStatus(
        statusHost,
        `Pipeline finished (${steps.length} step(s), ${formatBytes(current.size)} → ${formatBytes(bytes.length)}).`,
        "success",
        makeDownloadBtn("Download Again", () => downloadPdfBytes(bytes, name))
      );
    } catch (err) {
      setStatus(statusHost, friendlyError(err), "error");
    } finally {
      btn.disabled = false;
    }
  });

  renderSteps();
  root.append(dropzone, ui, listEl, actionBar, statusHost);
}
