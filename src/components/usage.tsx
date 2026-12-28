import type { Shot } from "@/lib/types";
import { clock, many, type Usage } from "@/lib/usage";

/** One short line under a picture: time on the left, tokens on the right. */
export function UseTag({ use }: { use?: Usage | null }) {
  if (!use || (use.seconds === undefined && use.tokens === undefined)) return null;
  return (
    <div className="use num">
      <span>{use.seconds !== undefined && <><span className="sr">Made in </span>{clock(use.seconds, true)}</>}</span>
      <span>{use.tokens !== undefined && <>{many(use.tokens)}<span className="sr"> tokens</span></>}</span>
    </div>
  );
}

/** The same as a sentence, for places with room. */
export function UseLine({ use }: { use?: Usage | null }) {
  const time = use?.seconds !== undefined ? ` in ${clock(use.seconds)}` : "", tokens = use?.tokens !== undefined ? ` with ${many(use.tokens)} tokens` : "";
  return <p className="use-line num">{time || tokens ? `Made${time}${tokens}` : "Time and tokens were not recorded"}</p>;
}

const ROWS = [["seconds", "Time"], ["tokens", "Tokens used"], ["written", "Written"], ["read", "Read"], ["again", "Read again"]] as const;
/** Every figure for one page, next to the page made without a skill. */
export function UseTable({ cols }: { cols: [string, Shot | undefined][] }) {
  if (!cols.some(([, s]) => s?.use)) return null;
  return (
    <table className="use-table num">
      <thead><tr><th scope="col"><span className="sr">Figure</span></th>{cols.map(([name]) => <th key={name} scope="col">{name}</th>)}</tr></thead>
      <tbody>{ROWS.map(([k, label], i) => <tr key={k} className={i > 1 ? "part" : ""}><th scope="row">{label}</th>{cols.map(([name, s]) => { const v = s?.use?.[k]; return <td key={name}>{v === undefined ? "\u2013" : k === "seconds" ? clock(v) : many(v)}</td>; })}</tr>)}</tbody>
    </table>
  );
}
