import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Product images may be up to 5 MB (enforced server-side); the default
    // server action body limit is 1 MB. 6 MB leaves room for multipart overhead.
    serverActions: { bodySizeLimit: "6mb" },
  },
};

export default nextConfig;
