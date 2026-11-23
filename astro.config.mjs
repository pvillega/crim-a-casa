import { defineConfig } from "astro/config";

// Fully static build; Cloudflare serves dist/ as Workers static assets.
export default defineConfig({
  site: "https://crimacasa.com",
  trailingSlash: "always",
});
