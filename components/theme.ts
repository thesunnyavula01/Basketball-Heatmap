/** App colors, used outside any team's pages. */
export const DEFAULT_BRAND = { primary: "#0b3d91", secondary: "#f5b700" };

/** Black or white text, whichever reads better on the given hex color. */
export function textOn(hex: string) {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return "#ffffff";
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? "#111111" : "#ffffff";
}

/** CSS variables that drive the MaxPreps-style theme. */
export function themeVars(primary: string, secondary: string) {
  return {
    "--brand": primary,
    "--brand-2": secondary,
    "--brand-text": textOn(primary),
  } as Record<string, string>;
}
