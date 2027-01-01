import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const serviceWorker = readFileSync(
  resolve(import.meta.dirname, "../client/public/service-worker.js"),
  "utf8"
);
const manifest = JSON.parse(
  readFileSync(
    resolve(import.meta.dirname, "../client/public/manifest.webmanifest"),
    "utf8"
  )
);

describe("installable web app configuration", () => {
  it("defines an installable standalone manifest with a branded icon", () => {
    expect(manifest).toMatchObject({
      short_name: "Cal SV",
      display: "standalone",
      start_url: "/",
      theme_color: "#1f312c",
    });
    expect(manifest.icons[0]).toMatchObject({
      type: "image/png",
      purpose: "any maskable",
    });
  });

  it("precaches a redirect-free shell and falls back to it for offline navigation", () => {
    expect(serviceWorker).toContain(
      'const APP_SHELL = ["/", "/manifest.webmanifest"]'
    );
    expect(serviceWorker).toContain('if (request.mode === "navigate")');
    expect(serviceWorker).toContain('caches.match("/")');
    expect(serviceWorker).toContain('url.pathname.startsWith("/api/")');
  });
});
