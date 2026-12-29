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

/**
 * The admin console is a separate deployment (apps/admin). Old /admin links and
 * bookmarks are permanently (308) redirected there. NEXT_PUBLIC_ADMIN_URL is read
 * at build time; it defaults to the production admin URL.
 */
const ADMIN_URL = (process.env.NEXT_PUBLIC_ADMIN_URL || "https://vijesh-order-admin.vercel.app").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    // Product images are served from Supabase Storage's public bucket.
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
    ],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async redirects() {
    return [
      { source: "/admin", destination: `${ADMIN_URL}/`, permanent: true },
      { source: "/admin/:path*", destination: `${ADMIN_URL}/:path*`, permanent: true },
    ];
  },
};

export default nextConfig;
