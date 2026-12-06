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
