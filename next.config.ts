import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // v6.17: the old refresher address (/tour/send-an-invitation?part=invite) now lives at /tour/invite.
  async redirects() {
    return [
      {
        source: "/tour/send-an-invitation",
        has: [{ type: "query" as const, key: "part", value: "(?<part>[a-z0-9-]+)" }],
        destination: "/tour/:part",
        permanent: false,
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
