import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// Content Security Policy: only our own scripts, styles and fonts load. Images may come from any
// https host because members and admins paste photo and poster links.
// Google sign-in (Firebase Auth) needs these, only when it is set up.
const authDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN;

// Razorpay's checkout, only when payments are set up.
const pay = Boolean(process.env.RAZORPAY_KEY_ID);
const razorpay = "https://checkout.razorpay.com https://api.razorpay.com";

const paymentPolicy = pay ? `payment=(self ${razorpay.split(" ").map((u) => `"${u}"`).join(" ")})` : "payment=()";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}${authDomain ? " https://apis.google.com" : ""}${pay ? " https://checkout.razorpay.com" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self'",
  `connect-src 'self'${authDomain ? " https://identitytoolkit.googleapis.com https://securetoken.googleapis.com" : ""}${pay ? " https://api.razorpay.com https://lumberjack.razorpay.com" : ""}`,
  `frame-src https://calendar.google.com${authDomain ? ` https://${authDomain}` : ""}${pay ? ` ${razorpay}` : ""}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: `camera=(self), microphone=(), geolocation=(), ${paymentPolicy}` },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
];

// Pages behind login should never show up in search results.
const privatePaths = ["/login", "/change-password", "/dashboard/:path*", "/admin/:path*", "/events/:slug/board", "/events/:slug/attendees", "/events/:slug/scan", "/events/:slug/attendance", "/admin/money", "/checkin/:path*", "/certificate/:path*", "/leaderboard"];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      ...privatePaths.map((source) => ({ source, headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] })),
    ];
  },
};

export default nextConfig;
