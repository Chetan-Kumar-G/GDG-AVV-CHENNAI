import type { MetadataRoute } from "next";

// Public pages can be indexed. Member-only pages are also sent with a noindex header (next.config.ts).
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/dashboard", "/change-password", "/login", "/events/*/board", "/events/*/attendees", "/checkin", "/certificate", "/leaderboard"],
    },
  };
}
