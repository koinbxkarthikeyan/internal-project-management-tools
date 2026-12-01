import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets the dev server be opened from other machines on the office LAN
  // (e.g. http://172.16.17.48:3000). Without this, Next blocks dev assets and
  // the HMR socket for non-localhost hosts, so the page never hydrates and
  // clicks (side panels, menus) do nothing.
  allowedDevOrigins: ["172.16.17.48", "172.16.17.*"],
  // The guide's screenshots rarely change: a browser keeps them for a day and refreshes them in the background after that.
  async headers() {
    return [{ source: "/guide/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] }];
  },
};

export default nextConfig;
