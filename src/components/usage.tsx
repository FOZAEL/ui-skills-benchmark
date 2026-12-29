import { clock, many, type Usage } from "@/lib/usage";

/** "14 min 10 s, 495K tokens", or as much of it as we know. */
export function spent(use?: Usage | null, join = ", ") {
  return [use?.seconds !== undefined && clock(use.seconds), use?.tokens !== undefined && `${many(use.tokens)} tokens`].filter(Boolean).join(join);
}
/** The line under a picture. */
export const UseTag = ({ use }: { use?: Usage | null }) => { const t = spent(use); return t ? <span className="use num">{t}</span> : null; };
