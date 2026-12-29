import "server-only";
import { activeModels, activeTypes, board, logoOf, shotOf, testedSkills } from "./queries";
import { rateModels, rateSkills } from "./rating";
import type { Logo, Mode, PageType, Shot } from "./types";

export type Standing = {
  id: number; name: string; author: string; logo?: Logo; maker?: string; href?: string; shot?: Shot; baseline: boolean;
  votes: number; rating: number | null; margin: number; place: number | null;
};

/**
 * Skills or AI models, best first. `rated` is false while nothing has the votes it needs:
 * the rows then follow the number of votes, because there is no quality to order them by yet.
 */
export function standings(by: "skills" | "models", type?: PageType, mode?: Mode): { rows: Standing[]; rated: boolean } {
  const b = board(), f = { typeId: type?.id, mode }, types = type ? b.types.filter((t) => t.slug === type.slug) : activeTypes();
  let rows: Standing[];
  if (by === "skills") {
    const skills = testedSkills(), base = skills.find((s) => s.baseline);
    rows = (base ? rateSkills(skills.map((s) => s.id), base.id, f) : []).map((r) => {
      const s = skills.find((x) => x.id === r.id)!;
      return { ...r, name: s.name, author: s.author, logo: logoOf(s), href: s.baseline ? undefined : `/skills/${s.slug}`, shot: shotOf(b, s.slug, types), baseline: !!s.baseline, place: null };
    });
  } else {
    const models = activeModels();
    rows = rateModels(models.map((m) => m.id), f).map((r) => {
      const m = models.find((x) => x.id === r.id)!, own = { ...b, models: b.models.filter((x) => x.slug === m.slug) };
      return { ...r, name: m.name, author: m.maker, maker: m.maker, shot: b.skills.map((s) => shotOf(own, s.slug, types)).find(Boolean), baseline: false, place: null };
    });
  }
  const rated = rows.some((r) => r.rating !== null && !r.baseline);
  if (!rated) return { rows: rows.sort((x, y) => y.votes - x.votes), rated };
  rows.sort((x, y) => (y.rating ?? -1e9) - (x.rating ?? -1e9));
  rows.filter((r) => r.rating !== null).forEach((r, i) => { r.place = i + 1; });
  return { rows, rated };
}
