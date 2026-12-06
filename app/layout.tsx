import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import type { CSSProperties } from "react";
import { PendingSync } from "@/components/pending-sync";
import { ServiceWorkerRegister } from "@/components/sw-register";
import { SiteHeader } from "@/components/site-header";
import { getTeam, textOn } from "@/lib/team";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Shot Chart",
  description: "Live basketball shot charts, heatmaps and box scores",
  appleWebApp: { capable: true, title: "Shot Chart", statusBarStyle: "default" },
};

/** Phone browsers tint their toolbar with the team color. */
export async function generateViewport(): Promise<Viewport> {
  const team = await getTeam();
  return { themeColor: team?.primary_color ?? "#0b3d91" };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const team = await getTeam();
  // Team colors drive the MaxPreps-style theme everywhere via CSS variables.
  const brand = team?.primary_color ?? "#0b3d91";
  const theme = {
    "--brand": brand,
    "--brand-2": team?.secondary_color ?? "#ffffff",
    "--brand-text": textOn(brand),
  } as CSSProperties;

  return (
    <html
      lang="en"
      style={theme}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <SiteHeader teamName={team ? `${team.name}${team.mascot ? ` ${team.mascot}` : ""}` : null} logoUrl={team?.logo_url ?? null} />
        {children}
        <PendingSync />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
