import Link from "next/link";
import { signed, slot, type Board } from "@/lib/types";
import { PromptIcon } from "./icons";
import { ModelName } from "./names";
import { PageShot } from "./shot";
import { UseTag } from "./usage";

/** A skill's own page: page types in rows, AI models in columns. Each picture opens next to the page made with no skill. */
export function TypesByModel({ board, skill, lifts }: { board: Board; skill: string; lifts: Record<string, number | null> }) {
  const base = board.skills.find((s) => s.baseline)?.slug ?? skill, cols = { gridTemplateColumns: `230px repeat(${board.models.length}, minmax(0, 1fr))` };
  return (
    <div className="scroll bleed"><div className="sheet by-type" style={{ minWidth: 248 + board.models.length * 180 }}>
      <div className="sheet-row sheet-head" style={cols}><span />{board.models.map((m) => <div key={m.slug} className="model-lift"><ModelName m={m} />{lifts[m.slug] != null && <span className="num">Lift {signed(lifts[m.slug]!)}</span>}</div>)}</div>
      {board.types.map((t) => (
        <div className="sheet-row" key={t.slug} style={cols}>
          <div><h3>{t.name}</h3><p className="typed"><PromptIcon size={16} /><span>{t.prompt}</span></p></div>
          {board.models.map((m) => {
            const shot = board.shots[slot(skill, m.slug, t.slug)];
            return shot ? <div key={m.slug}><Link className="cell" href={`/compare?type=${t.slug}&a=${skill}/${m.slug}&b=${base}/${m.slug}`} aria-label={`Compare ${t.name} by ${m.name}`}><PageShot shot={shot} alt="" /></Link><UseTag use={shot.use} /></div> : <div key={m.slug} className="none">Not made yet</div>;
          })}
        </div>
      ))}
    </div></div>
  );
}
