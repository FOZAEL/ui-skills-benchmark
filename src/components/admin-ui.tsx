"use client";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useState, useTransition, type ReactNode } from "react";
import type { Told } from "@/app/admin/actions";

/** A form that says how it went. It is sent from onSubmit because React empties forms that use `action`, even after a mistake. */
export function ActForm({ action, children, label, busy = "Saving", className = "form" }: { action: (t: Told, f: FormData) => Promise<Told>; children: ReactNode; label: string; busy?: string; className?: string }) {
  const [told, send, wait] = useActionState(action, null);
  return (
    <form className={className} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => send(f)); }}>
      {children}
      <div className="acts"><button className="btn primary" disabled={wait}>{wait ? busy : label}</button><p role="status" className={told && !told.ok ? "" : "mut"} style={told && !told.ok ? { color: "var(--bad)" } : undefined}>{wait ? "" : told?.text}</p></div>
    </form>
  );
}

/** Runs an action right away, or asks once more first when `sure` is given. */
export function Do({ run, children, sure, className = "text", label }: { run: () => Promise<void>; children: ReactNode; sure?: string; className?: string; label?: string }) {
  const [ask, setAsk] = useState(false), [busy, go] = useTransition();
  useEffect(() => {
    if (!ask) return;
    const t = setTimeout(() => setAsk(false), 6000);
    return () => clearTimeout(t);
  }, [ask]);
  return <button type="button" className={`${className} ${ask ? "danger" : ""}`} aria-label={ask ? undefined : label} disabled={busy} onClick={() => (sure && !ask ? setAsk(true) : go(async () => { await run(); setAsk(false); }))}>{ask ? sure : children}</button>;
}

export function ImportForm() {
  const router = useRouter(), [busy, setBusy] = useState(false), [said, setSaid] = useState<string[]>([]);
  return (
    <form className="form" onSubmit={async (e) => {
      e.preventDefault();
      const file = new FormData(e.currentTarget).get("zip");
      if (!(file instanceof File) || !file.size) return setSaid(["Choose a zip file."]);
      setBusy(true); setSaid([]);
      try {
        const r = await fetch("/admin/import", { method: "POST", body: file, headers: { "Content-Type": "application/zip" } }), v = await r.json();
        setSaid(v.error ? [v.error] : [`${v.added} pages added, ${v.replaced} replaced, ${v.noted} got new time and token figures, ${v.same} already here. New: ${v.skills} skills, ${v.models} models, ${v.types} page types.`, ...v.problems]);
        router.refresh();
      } catch {
        setSaid(["The upload did not finish. Check your connection and try again."]);
      }
      setBusy(false);
    }}>
      <label className="label wide">Results file (.zip)<input className="field" style={{ paddingTop: 11 }} type="file" name="zip" accept=".zip,application/zip" required /></label>
      <div className="acts"><button className="btn primary" disabled={busy}>{busy ? "Importing" : "Import"}</button></div>
      <div className="wide" role="status">{said.length > 0 && <ul className="says" style={{ margin: 0, paddingLeft: 34 }}>{said.map((s) => <li key={s}>{s}</li>)}</ul>}</div>
    </form>
  );
}
