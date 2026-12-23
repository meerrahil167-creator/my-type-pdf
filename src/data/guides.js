export const GUIDES = [
  {
    slug: "how-to-merge-pdfs-privately",
    title: "How to Merge PDFs Free Without Uploading Sensitive Files",
    description: "Step-by-step guide to combining contracts, resumes, and receipts locally in your browser with zero uploads and zero watermarks.",
    date: "2026-12-01",
    readTime: "4 min read",
    toolSlug: "merge-pdf",
    sections: [
      {
        heading: "Why client-side merging matters",
        body: "Most free online PDF sites upload your files to remote cloud servers before stitching them together. For tax documents, bank statements, medical records, or client NDAs, uploading creates unnecessary exposure. My Type PDF performs the entire merge directly inside your browser tab's memory.",
      },
      {
        heading: "How to combine PDFs in 3 steps",
        body: "Open the Merge PDF tool, drop all your documents in at once, arrange them in the exact sequence you need using the order buttons, and press Merge PDFs. The output keeps original vector fonts, clickable links, and crisp resolution with zero added watermarks.",
      },
      {
        heading: "Pro tip: polish after merging",
        body: "After combining several chapters or invoices, jump straight to Page Numbers or Compress PDF to add continuous pagination and keep email attachments safely under 10 MB.",
      },
    ],
  },
  {
    slug: "how-to-compress-pdf-for-email",
    title: "How to Compress a PDF for Email and Upload Portals",
    description: "Learn the difference between lossless structural cleanup and image-based compression so your PDFs hit strict MB limits cleanly.",
    date: "2026-12-04",
    readTime: "5 min read",
    toolSlug: "compress-pdf",
    sections: [
      {
        heading: "Know what makes a PDF heavy",
        body: "Oversized PDFs are almost always caused by high-DPI embedded scans, uncompressed camera photos, or leftover metadata streams. Before shrinking blindly, run the PDF Size Analyzer to spot what is inflating your file.",
      },
      {
        heading: "Choosing the right compression level",
        body: "Start with Lossless Cleanup if you must preserve crisp selectable text. When strict portals demand under 1 MB or 2 MB, switch to Balanced or Max Shrink to re-encode pages at optimized JPEG resolution.",
      },
      {
        heading: "Check readability before sending",
        body: "Always glance over fine print, barcodes, and signatures after heavy compression to ensure everything stays crisp and legible.",
      },
    ],
  },
  {
    slug: "how-to-redact-pdf-permanently",
    title: "How to Properly Redact a PDF (Don't Just Draw a Black Box)",
    description: "Why covering text with a black shape still leaks data — and how true raster redaction permanently wipes confidential information.",
    date: "2026-12-07",
    readTime: "4 min read",
    toolSlug: "redact-pdf",
    sections: [
      {
        heading: "The black-rectangle mistake",
        body: "A surprisingly common leak happens when someone draws a black shape over an address or ID number in a basic editor. Anyone who opens the PDF can simply highlight, copy, and paste the hidden text right underneath.",
      },
      {
        heading: "How true redaction works",
        body: "My Type PDF's Redact tool paints solid blackout rectangles and then rasterizes each redacted page into a brand-new flat image layer. The original underlying text glyphs and vector objects are irreversibly discarded from those pages.",
      },
      {
        heading: "Don't forget hidden metadata",
        body: "After redacting visible text, run the Privacy & Metadata Scanner to strip author names, document titles, comments, and creation dates before publishing.",
      },
    ],
  },
  {
    slug: "encrypt-pdf-with-aes-256",
    title: "How to Password Protect a PDF with AES-256 Encryption",
    description: "Protect payroll sheets, contracts, and personal IDs with real AES-256 passwords and print/copy restrictions right inside your browser.",
    date: "2026-12-10",
    readTime: "4 min read",
    toolSlug: "encrypt-pdf",
    sections: [
      {
        heading: "User password vs. owner password",
        body: "A user password locks the PDF so nobody can open or view it without typing the passphrase. An owner password protects document permissions such as printing, copying text, or modifying pages.",
      },
      {
        heading: "Zero-knowledge encryption",
        body: "Because My Type PDF encrypts with pure JavaScript AES-256 inside your browser, neither the file nor your password ever crosses the network. Save your password in a trusted password manager because there is no server-side reset.",
      },
    ],
  },
  {
    slug: "organize-and-rotate-scanned-pdfs",
    title: "How to Fix Sideways Scans and Reorder PDF Pages Fast",
    description: "A quick workflow for turning messy phone scans into cleanly oriented, ordered, and cropped PDF documents.",
    date: "2026-12-12",
    readTime: "3 min read",
    toolSlug: "organize-pages",
    sections: [
      {
        heading: "Fix individual pages visually",
        body: "Load your document into Organize Pages to see every page side by side as crisp thumbnails. Rotate just the sideways pages, remove accidental blanks, duplicate cover sheets, and reorder freely.",
      },
      {
        heading: "Standardize mixed dimensions",
        body: "If your packet mixes phone photos with A4 exports, follow up with Crop & Resize PDF to unify every page onto clean A4 or US Letter sheets.",
      },
    ],
  },
  {
    slug: "automate-tasks-with-pdf-workflows",
    title: "Automate Repetitive PDF Tasks with One-Click Workflow Pipelines",
    description: "Chain watermark, page numbers, metadata stripping, compression, and AES-256 encryption into a single pass.",
    date: "2026-12-15",
    readTime: "4 min read",
    toolSlug: "pdf-workflow",
    sections: [
      {
        heading: "Stop repeating the same 4 tools",
        body: "Preparing client deliverables often means stripping metadata, adding page numbers, stamping a Confidential watermark, compressing, and locking with a password. Downloading and re-uploading five times wastes minutes.",
      },
      {
        heading: "Built-in ready-to-run presets",
        body: "Open PDF Workflow Builder and choose a preset like Email Ready or Confidential Share, or assemble your own custom sequence. Every step executes in memory in exact top-to-bottom order.",
      },
    ],
  },
  {
    slug: "create-gst-invoice-pdf-free",
    title: "How to Generate a GST Tax Invoice PDF Free in Seconds",
    description: "Create print-ready A4 GST invoices with automatic CGST+SGST or IGST calculation, HSN/SAC codes, and zero sign-up.",
    date: "2026-12-18",
    readTime: "3 min read",
    toolSlug: "gst-invoice",
    sections: [
      {
        heading: "Intra-state vs. inter-state GST",
        body: "Select Intra-State to split tax automatically into equal CGST and SGST lines, or choose Inter-State to apply a single IGST line. Change any item's quantity, rate, or slab (0%–28%) and totals recalculate instantly.",
      },
      {
        heading: "Private billing data",
        body: "Your customer names, GSTIN numbers, and pricing never leave your browser tab. Export clean watermark-free A4 PDFs straight from your phone or laptop.",
      },
    ],
  },
  {
    slug: "batch-process-multiple-pdfs-to-zip",
    title: "How to Batch Compress, Watermark, or Encrypt Dozens of PDFs at Once",
    description: "Skip clicking one file at a time. Drop an entire folder of PDFs and export every processed document inside one ZIP file.",
    date: "2026-12-21",
    readTime: "3 min read",
    toolSlug: "batch-pdf",
    sections: [
      {
        heading: "One queue, one ZIP download",
        body: "Open Batch PDF Processor, drop all your PDFs together, select an action such as Strip Hidden Metadata, Compress, Watermark, or AES-256 Encrypt, and run the whole queue locally in your browser.",
      },
      {
        heading: "Combine with Fingerprint PDF for leaks",
        body: "Need to share the same confidential deck with 20 partners? Use Fingerprint PDF to give every recipient a uniquely watermarked and trace-coded copy in a single ZIP.",
      },
    ],
  },
];

export const GUIDES_BY_SLUG = Object.fromEntries(GUIDES.map((g) => [g.slug, g]));
