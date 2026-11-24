import { defineConfig } from "astro/config";

// Fully static build; Cloudflare serves dist/ as Workers static assets.
export default defineConfig({
  site: "https://crimacasa.com",
  trailingSlash: "always",
  // One stylesheet for the whole site, cached once, instead of 4 to 13 KB of styles repeated in every page.
  build: { inlineStylesheets: "never" },
  // Scoped styles mark elements with a short class rather than a data-astro-cid attribute on every element.
  scopedStyleStrategy: "class",
  vite: { build: { cssCodeSplit: false } },
});
