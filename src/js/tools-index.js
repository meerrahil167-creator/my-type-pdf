/**
 * Lazy-loaded registry mapping every tool slug to its mount function.
 */
const LOADERS = {
  "merge-pdf": () => import("./tools/organize.js").then((m) => m.mountMergePdf),
  "split-pdf": () => import("./tools/organize.js").then((m) => m.mountSplitPdf),
  "organize-pages": () => import("./tools/organize.js").then((m) => m.mountOrganizePages),
  "rotate-pdf": () => import("./tools/organize.js").then((m) => m.mountRotatePdf),
  "delete-pages": () => import("./tools/organize.js").then((m) => m.mountDeletePages),
  "extract-pages": () => import("./tools/organize.js").then((m) => m.mountExtractPages),
  "crop-resize-pdf": () => import("./tools/organize.js").then((m) => m.mountCropResizePdf),

  "compress-pdf": () => import("./tools/optimize.js").then((m) => m.mountCompressPdf),
  "pdf-size-analyzer": () => import("./tools/optimize.js").then((m) => m.mountSizeAnalyzer),
  "repair-pdf": () => import("./tools/optimize.js").then((m) => m.mountRepairPdf),
  "invert-pdf": () => import("./tools/optimize.js").then((m) => m.mountInvertPdf),

  "edit-pdf": () => import("./tools/edit.js").then((m) => m.mountEditPdf),
  "add-watermark": () => import("./tools/edit.js").then((m) => m.mountWatermarkPdf),
  "page-numbers": () => import("./tools/edit.js").then((m) => m.mountPageNumbers),
  "headers-footers": () => import("./tools/edit.js").then((m) => m.mountHeadersFooters),
  "flatten-pdf": () => import("./tools/edit.js").then((m) => m.mountFlattenPdf),

  "encrypt-pdf": () => import("./tools/security.js").then((m) => m.mountEncryptPdf),
  "remove-password": () => import("./tools/security.js").then((m) => m.mountRemovePassword),
  "redact-pdf": () => import("./tools/security.js").then((m) => m.mountRedactPdf),
  "privacy-scanner": () => import("./tools/security.js").then((m) => m.mountPrivacyScanner),
  "compare-pdfs": () => import("./tools/security.js").then((m) => m.mountComparePdfs),

  "images-to-pdf": () => import("./tools/convert.js").then((m) => m.mountImagesToPdf),
  "pdf-to-images": () => import("./tools/convert.js").then((m) => m.mountPdfToImages),
  "extract-text": () => import("./tools/convert.js").then((m) => m.mountExtractText),
  "txt-to-pdf": () => import("./tools/convert.js").then((m) => m.mountTxtToPdf),

  "pdf-workflow": () => import("./tools/workflow.js").then((m) => m.mountWorkflow),

  "markdown-to-pdf": () => import("./tools/converters-plus.js").then((m) => m.mountMarkdownToPdf),
  "html-to-pdf": () => import("./tools/converters-plus.js").then((m) => m.mountHtmlToPdf),
  "csv-to-pdf": () => import("./tools/converters-plus.js").then((m) => m.mountCsvToPdf),
  "pdf-to-csv": () => import("./tools/converters-plus.js").then((m) => m.mountPdfToCsv),
  "pdf-to-html": () => import("./tools/converters-plus.js").then((m) => m.mountPdfToHtml),
  "pdf-to-audio": () => import("./tools/converters-plus.js").then((m) => m.mountPdfToAudio),

  "scan-to-pdf": () => import("./tools/power-tools.js").then((m) => m.mountScanToPdf),
  "gst-invoice": () => import("./tools/power-tools.js").then((m) => m.mountGstInvoice),
  "pdf-nup": () => import("./tools/power-tools.js").then((m) => m.mountPdfNup),
  "pdf-booklet": () => import("./tools/power-tools.js").then((m) => m.mountPdfBooklet),
  "blank-page-remover": () => import("./tools/power-tools.js").then((m) => m.mountBlankPageRemover),
  "stamp-image-pdf": () => import("./tools/power-tools.js").then((m) => m.mountStampImagePdf),
  "fingerprint-pdf": () => import("./tools/power-tools.js").then((m) => m.mountFingerprintPdf),
  "batch-pdf": () => import("./tools/power-tools.js").then((m) => m.mountBatchPdf),
};

export async function mountToolBySlug(slug, root) {
  const loader = LOADERS[slug];
  if (!loader) {
    root.innerHTML = `<div class="status-banner error">Tool module "${slug}" was not found.</div>`;
    return;
  }
  root.innerHTML = "";
  try {
    const mount = await loader();
    mount(root);
  } catch (err) {
    console.error(err);
    root.innerHTML = `<div class="status-banner error">Failed to load tool: ${err.message}</div>`;
  }
}
