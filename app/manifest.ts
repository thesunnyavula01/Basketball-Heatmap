import type { MetadataRoute } from "next";
import { DEFAULT_BRAND } from "@/components/theme";

/** Lets coaches install the app on a tablet's home screen; the tracker then works offline. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Shot Chart",
    short_name: "Shot Chart",
    description: "Live basketball shot charts, heatmaps and box scores for your team",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0a0a0a",
    theme_color: DEFAULT_BRAND.primary,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [{ name: "My teams", url: "/", description: "Pick a team and a game to track" }],
  };
}
