// Small helpers for reading FormData in server actions.

export function text(fd: FormData, name: string): string {
  return String(fd.get(name) ?? "").trim();
}

export function optionalText(fd: FormData, name: string): string | null {
  return text(fd, name) || null;
}

/** Empty → null; non-integer → NaN (callers validate). */
export function optionalInt(fd: FormData, name: string): number | null {
  const v = text(fd, name);
  if (!v) return null;
  return /^-?\d+$/.test(v) ? Number(v) : NaN;
}

export function isHexColor(v: string) {
  return /^#[0-9a-fA-F]{6}$/.test(v);
}

/** Friendly messages for common Postgres errors from Supabase. */
export function dbError(error: { code?: string; message: string }): string {
  if (error.code === "23505") return "That already exists.";
  if (error.code === "23514") return "One of the values is out of range.";
  if (error.code === "42501") return "You don't have permission to do that.";
  return error.message;
}

const RULES = ["hs", "college", "nba"] as const;
export type TeamFormValues = {
  name: string;
  school: string | null;
  mascot: string | null;
  primary_color: string;
  secondary_color: string;
  logo_url: string | null;
  three_point_rule: (typeof RULES)[number];
};

/** Team name, colors, logo and three-point line from the team form. */
export function parseTeamForm(fd: FormData): { ok: true; values: TeamFormValues } | { ok: false; error: string } {
  const values: TeamFormValues = {
    name: text(fd, "name").slice(0, 60),
    school: optionalText(fd, "school")?.slice(0, 80) ?? null,
    mascot: optionalText(fd, "mascot")?.slice(0, 40) ?? null,
    primary_color: text(fd, "primary_color"),
    secondary_color: text(fd, "secondary_color"),
    logo_url: optionalText(fd, "logo_url"),
    three_point_rule: text(fd, "three_point_rule") as TeamFormValues["three_point_rule"],
  };
  if (!values.name) return { ok: false, error: "Team name is required." };
  if (!isHexColor(values.primary_color) || !isHexColor(values.secondary_color))
    return { ok: false, error: "Colors must be hex values like #0b3d91." };
  if (!RULES.includes(values.three_point_rule)) return { ok: false, error: "Pick a three-point line." };
  if (values.logo_url && !/^https:\/\//.test(values.logo_url)) return { ok: false, error: "Logo URL must start with https://" };
  return { ok: true, values };
}
