import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Suspense, type CSSProperties } from "react";
import { PendingSync } from "@/components/pending-sync";
import { ServiceWorkerRegister } from "@/components/sw-register";
import { DEFAULT_BRAND, themeVars } from "@/components/theme";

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
  description: "Live basketball shot charts, heatmaps and box scores for your team",
  appleWebApp: { capable: true, title: "Shot Chart", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: DEFAULT_BRAND.primary };

export default function RootLayout({ children }: LayoutProps<"/">) {
  // App colors; a team's pages override these with the team's own colors.
  const theme = themeVars(DEFAULT_BRAND.primary, DEFAULT_BRAND.secondary) as CSSProperties;

  return (
    <html
      lang="en"
      style={theme}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <Suspense fallback={null}>
          <PendingSync />
        </Suspense>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
