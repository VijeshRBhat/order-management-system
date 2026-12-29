import path from "node:path";
import type { NextConfig } from "next";

/**
 * Admin console. A separate Next.js app (own origin, own session cookies, own
 * deployment) that compiles the shared backend code in ../../src through the
 * "@/*" path alias; `externalDir` lets SWC/webpack compile files outside this
 * directory.
 */

// "View storefront" POSTs to /storefront-handoff, which redirects to the storefront's
// /auth/confirm; form-action applies to that redirect, so the storefront origin is allowed.
const storefrontOrigin = new URL(process.env.NEXT_PUBLIC_STOREFRONT_URL || "https://vijesh-order-management.vercel.app").origin;

/** Same baseline hardening as the storefront, plus "never index this console". */
const securityHeaders = [
  // Forbid framing (clickjacking). frame-ancestors supersedes X-Frame-Options; send both for older browsers.
  {
    key: "Content-Security-Policy",
    value: `frame-ancestors 'none'; base-uri 'self'; form-action 'self' ${storefrontOrigin}`,
  },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Trace server dependencies from the repo root so ../../src and the hoisted
  // node_modules are included in the deployment output.
  outputFileTracingRoot: path.join(__dirname, "../.."),
  experimental: {
    externalDir: true,
    // Product images may be up to 5 MB (enforced server-side); the default
    // server action body limit is 1 MB. 6 MB leaves room for multipart overhead.
    serverActions: { bodySizeLimit: "6mb" },
  },
  // Lint runs once for the whole repo from the root (`npm run lint`).
  eslint: { ignoreDuringBuilds: true },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
    ],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
