/** Sends JSON and gives back JSON. Throws with a sentence that can be shown. */
export async function post<T>(url: string, body: object = {}): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const v = await r.json().catch(() => null);
  if (!r.ok || !v) throw new Error(v?.error ?? "Something went wrong. Please try again.");
  return v;
}
