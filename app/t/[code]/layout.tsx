import type { Metadata, Viewport } from "next";
import type { CSSProperties } from "react";
import { TeamHeader } from "@/components/site-header";
import { themeVars } from "@/components/theme";
import { getMembership, getTeamByCode, teamDisplayName, teamOr404 } from "@/lib/team";

export async function generateMetadata({ params }: LayoutProps<"/t/[code]">): Promise<Metadata> {
  const team = await getTeamByCode((await params).code);
  return {
    title: team ? `${teamDisplayName(team)} · Shot Chart` : "Shot Chart",
    // Shared links are unlisted: keep them out of search engines
    robots: { index: false, follow: false },
  };
}

/** Phone browsers tint their toolbar with the team color. */
export async function generateViewport({ params }: LayoutProps<"/t/[code]">): Promise<Viewport> {
  const team = await getTeamByCode((await params).code);
  return team ? { themeColor: team.primary_color } : {};
}

export default async function TeamLayout({ children, params }: LayoutProps<"/t/[code]">) {
  const { code } = await params;
  const team = await teamOr404(code);
  const membership = await getMembership(team.id);
  // Team colors drive the MaxPreps-style theme on every page of the team
  const theme = themeVars(team.primary_color, team.secondary_color) as CSSProperties;

  return (
    <div style={theme} className="flex min-h-full flex-1 flex-col">
      <TeamHeader base={`/t/${code}`} teamName={teamDisplayName(team)} logoUrl={team.logo_url} isMember={Boolean(membership)} />
      {children}
    </div>
  );
}
