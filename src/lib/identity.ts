/** Shared by the form and the server, so both say the same thing about the same input. */
export type Asked = "required" | "optional" | "off";
export const isAsked = (v: string): v is Asked => ["required", "optional", "off"].includes(v);

/** The address in small letters, or null when it cannot be one. */
export function cleanEmail(raw: string): string | null {
  const v = raw.trim().toLowerCase();
  return v.length <= 254 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/.test(v) ? v : null;
}
/** The username without @, taken from "@name", "name" or a link to a profile. */
export function cleanX(raw: string): string | null {
  const v = raw.trim().replace(/^(https?:\/\/)?(www\.|mobile\.)?(x|twitter)\.com\//i, "").replace(/^@/, "").replace(/[/?#].*$/, "");
  return /^[A-Za-z0-9_]{1,15}$/.test(v) ? v : null;
}
