import "../styles/main.css";
import { mountToolBySlug } from "./tools-index.js";

const THEME_KEY = "mytypepdf-theme";
const ACCENT_KEY = "mytypepdf-accent";

function initAccentPicker() {
  const dots = document.querySelectorAll("[data-swatch]");
  if (!dots.length) return;
  const current = document.documentElement.getAttribute("data-accent") || "vermilion";
  dots.forEach((d) => {
    d.classList.toggle("active", d.getAttribute("data-swatch") === current);
    d.addEventListener("click", () => {
      const next = d.getAttribute("data-swatch") || "vermilion";
      document.documentElement.setAttribute("data-accent", next);
      try { localStorage.setItem(ACCENT_KEY, next); } catch {}
      dots.forEach((x) => x.classList.toggle("active", x === d));
    });
  });
}

function applyTheme(light) {
  document.documentElement.classList.toggle("light", light);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", light ? "#F7F5F0" : "#0B0B0F");
  const btn = document.getElementById("theme-toggle");
  if (btn) {
    btn.setAttribute("aria-label", light ? "Switch to dark mode" : "Switch to light mode");
    btn.innerHTML = light
      ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`
      : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`;
  }
}

function initTheme() {
  const isLight = document.documentElement.classList.contains("light");
  applyTheme(isLight);
  const btn = document.getElementById("theme-toggle");
  if (btn) {
    btn.addEventListener("click", () => {
      const next = !document.documentElement.classList.contains("light");
      try { localStorage.setItem(THEME_KEY, next ? "light" : "dark"); } catch {}
      applyTheme(next);
    });
  }
}

function initMobileMenu() {
  const btn = document.getElementById("mobile-menu-btn");
  const nav = document.getElementById("primary-nav");
  if (btn && nav) {
    btn.addEventListener("click", () => {
      const open = nav.classList.toggle("open");
      btn.setAttribute("aria-expanded", String(open));
    });
  }
}

function initCatalogFilter() {
  const search = document.getElementById("tool-search");
  const pills = document.querySelectorAll("[data-filter-cat]");
  const cards = document.querySelectorAll("[data-tool-card]");
  if (!cards.length) return;

  let activeCat = "all";
  let query = "";

  function apply() {
    let shown = 0;
    cards.forEach((card) => {
      const cat = card.getAttribute("data-cat") || "";
      const hay = (card.getAttribute("data-search") || "").toLowerCase();
      const matchCat = activeCat === "all" || cat === activeCat;
      const matchQ = !query || hay.includes(query);
      const visible = matchCat && matchQ;
      card.style.display = visible ? "" : "none";
      if (visible) shown++;
    });
    const empty = document.getElementById("tools-empty");
    if (empty) empty.style.display = shown === 0 ? "block" : "none";
  }

  pills.forEach((p) => {
    p.addEventListener("click", () => {
      activeCat = p.getAttribute("data-filter-cat") || "all";
      pills.forEach((x) => x.classList.toggle("active", x === p));
      apply();
    });
  });

  if (search) {
    search.addEventListener("input", () => {
      query = search.value.trim().toLowerCase();
      apply();
    });
    // Quick keyboard shortcut: "/" focuses tool search
    document.addEventListener("keydown", (e) => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
        e.preventDefault();
        search.focus();
      }
    });
  }
}

function initServiceWorker() {
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    });
  }
}

function initActiveTool() {
  const root = document.getElementById("tool-workspace");
  if (!root) return;
  const slug = root.getAttribute("data-tool");
  if (slug) mountToolBySlug(slug, root);
}

initTheme();
initAccentPicker();
initMobileMenu();
initCatalogFilter();
initActiveTool();
initServiceWorker();
