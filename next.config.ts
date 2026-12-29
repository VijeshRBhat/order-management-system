import type { NextConfig } from "next";

/** Baseline hardening headers for every route. */
const securityHeaders = [
  // Forbid framing (clickjacking). frame-ancestors supersedes X-Frame-Options; send both for older browsers.
  {
    key: "Content-Security-Policy",
    value:
      "frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://checkout.stripe.com",
  },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // Product images may be up to 5 MB (enforced server-side); the default
    // server action body limit is 1 MB. 6 MB leaves room for multipart overhead.
    serverActions: { bodySizeLimit: "6mb" },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
