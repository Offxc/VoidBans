import { readFileSync } from "node:fs";

// Single source of truth for the site version is package.json; it is baked
// in at build time so the footer and staff sidebar can show it.
const { version } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

// The folder the site is served from, e.g. "/bans" as part of another site. Empty = its own address.
const basePath = (process.env.BASE_PATH ?? "").replace(/\/+$/, "");
if (basePath && !/^(\/[a-z0-9-]+)+$/.test(basePath)) throw new Error("BASE_PATH should look like /bans");

/** @type {import('next').NextConfig} */
const nextConfig = {
  basePath,
  env: { NEXT_PUBLIC_APP_VERSION: version, NEXT_PUBLIC_BASE_PATH: basePath },
  reactStrictMode: true,
  output: "standalone",
  experimental: {
    // Lets src/instrumentation.ts run at startup, which keeps the Discord bot online.
    instrumentationHook: true,
    // ws must be loaded from node_modules as-is. Bundling it breaks its optional
    // native helpers ("t.mask is not a function") the first time it sends a frame.
    serverComponentsExternalPackages: ["ws"],
  },
  // Security headers (including a nonce-based CSP) are set in
  // src/middleware.ts instead of here, a static header set at build time
  // can't include a per-request nonce, which Next.js's own inline
  // hydration scripts need to pass script-src without falling back to
  // 'unsafe-inline'. See middleware.ts for the full explanation.
};

export default nextConfig;
