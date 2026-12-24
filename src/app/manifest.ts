import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

// Lets people add the site to their home screen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${site.chapter} · ${site.college}`,
    short_name: "GDG Campus",
    description: site.tagline,
    start_url: "/events",
    display: "standalone",
    background_color: "#101014",
    theme_color: "#101014",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
