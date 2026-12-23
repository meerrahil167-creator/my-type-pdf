import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SKIP_DIRS = new Set(["node_modules", "dist", "src", "public", "scripts", ".git"]);

function collectHtmlInputs(dir, map = {}) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      collectHtmlInputs(path.join(dir, entry.name), map);
    } else if (entry.name.endsWith(".html")) {
      const full = path.join(dir, entry.name);
      const rel = path.relative(ROOT, full).replace(/\\/g, "/");
      const key = rel === "index.html" ? "index" : rel.replace(/\/index\.html$/, "").replace(/\.html$/, "").replace(/\//g, "__");
      map[key] = full;
    }
  }
  return map;
}

export default defineConfig({
  base: "/",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: collectHtmlInputs(ROOT),
    },
  },
});
