import type { MetadataRoute } from "next";
import { getTeam } from "@/lib/team";

/** Lets staff install the app on a tablet's home screen; the tracker then works offline. */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const team = await getTeam();
  const name = team ? `${team.name}${team.mascot ? ` ${team.mascot}` : ""} Shot Chart` : "Shot Chart";
  return {
    name,
    short_name: team?.name ?? "Shot Chart",
    description: "Live basketball shot charts, heatmaps and box scores",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0a0a0a",
    theme_color: team?.primary_color ?? "#0b3d91",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Track a game", url: "/admin/games", description: "Pick a game and log shots" },
      { name: "Shot charts", url: "/season" },
    ],
  };
}
