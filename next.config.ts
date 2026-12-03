import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

// CSP without per-request nonces keeps the public pages statically cacheable. Scripts are limited to this
// origin plus Razorpay Checkout; Next.js needs 'unsafe-inline' for its bootstrap scripts without nonces.
const csp = [
  "default-src 'self'",
  // Google Tag Manager / GA4 / Google ads measurement and the Meta Pixel load only after cookie consent (src/lib/analytics).
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://checkout.razorpay.com https://*.googletagmanager.com https://connect.facebook.net`,
  "style-src 'self' 'unsafe-inline' https://*.googletagmanager.com",
  "img-src 'self' data: blob: https://res.cloudinary.com https://*.googleusercontent.com https://*.razorpay.com https://*.google-analytics.com https://*.googletagmanager.com https://*.g.doubleclick.net https://*.google.com https://*.google.co.in https://www.facebook.com",
  "font-src 'self' data:",
  "connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com https://checkout.razorpay.com https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://*.g.doubleclick.net https://*.google.com https://www.facebook.com https://connect.facebook.net" + (isDev ? " ws: wss:" : ""),
  "frame-src https://api.razorpay.com https://checkout.razorpay.com https://*.googletagmanager.com https://td.doubleclick.net https://www.facebook.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

// Extra hosts the site is reached through (tunnels such as ngrok/cloudflared, a LAN IP when testing on a phone, a custom domain).
// Without this, Next.js rejects form posts whose Origin differs from the Host it sees: "Invalid Server Actions request".
// Comma-separated, host[:port] only, e.g. APP_ALLOWED_ORIGINS=192.168.1.20:3000,my-tunnel.ngrok-free.app
const extraHosts = (process.env.APP_ALLOWED_ORIGINS ?? "").split(",").map((h) => h.trim()).filter(Boolean);
const siteHost = (() => { try { return new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "").host; } catch { return ""; } })();
const allowedOrigins = [...new Set([...extraHosts, ...(siteHost ? [siteHost] : [])])];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  allowedDevOrigins: extraHosts.map((h) => h.replace(/:\d+$/, "")),
  experimental: { serverActions: { allowedOrigins } },
  images: {
    // Product photos come from Cloudinary and are resized there by src/lib/cloudinary-loader.ts.
    // Profile photos use the default loader, so every account that database links may point to must be listed.
    // The previous account (iombhcei) can be removed once no link points to it.
    remotePatterns: [...[...new Set([process.env.CLOUDINARY_CLOUD_NAME ?? "unset", "hmpck3dr", "iombhcei"])].map((cloud) => new URL(`https://res.cloudinary.com/${cloud}/image/upload/**`)), { protocol: "https", hostname: "*.googleusercontent.com", pathname: "/**" }],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=(self)" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
          ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]),
        ],
      },
    ];
  },
  async redirects() {
    return [
      // Legacy account routes → the new account section.
      { source: "/:path(profile|user-profile)", destination: "/account/profile", permanent: false },
      { source: "/orders", destination: "/account/orders", permanent: false },
      { source: "/addresses", destination: "/account/addresses", permanent: false },
      // Legacy search submit went to /search?q=…; results now live on the shop page.
      { source: "/search", destination: "/shop", permanent: true },
    ];
  },
};

export default nextConfig;
