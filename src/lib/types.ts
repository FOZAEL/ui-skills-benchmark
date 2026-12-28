import type { Usage } from "./usage";

export type Mode = "light" | "dark";
export type Choice = "a" | "b" | "tie" | "bad";
export type Skill = {
  id: number; slug: string; name: string; author: string; summary: string; repo_url: string; source_ref: string; license: string;
  install_cmd: string; files_json: string; files_note: string; baseline: number; status: "tested" | "waiting" | "hidden";
  safety: "passed" | "pending" | "failed"; safety_note: string; sort: number; created_at: number;
};
export type Model = { id: number; slug: string; name: string; maker: string; api_id: string; effort: string; active: number; sort: number };
export type PageType = { id: number; slug: string; name: string; prompt: string; active: number; sort: number };
export type Output = {
  id: string; skill_id: number; model_id: number; type_id: number; state: "live" | "hidden" | "replaced"; hash: string; thumbs: number;
  prompt: string; meta_json: string; source: string; created_at: number;
};
/** What a browser needs to show one tested page. */
export type Shot = { id: string; thumbs: boolean; use?: Usage };
export type SkillFile = { name: string; what: string; size: string };

export type BoardSkill = { slug: string; name: string; author: string; baseline: boolean; lift: number | null; votes: number };
export type BoardModel = { slug: string; name: string; maker: string };
export type BoardType = { slug: string; name: string; prompt: string };
/** Everything the tables need. shots is keyed by "skill/model/type" slugs. */
export type Board = { skills: BoardSkill[]; models: BoardModel[]; types: BoardType[]; shots: Record<string, Shot> };
export const slot = (skill: string, model: string, type: string) => `${skill}/${model}/${type}`;
export const signed = (v: number) => (v > 0 ? `+${v}` : v < 0 ? `\u2212${-v}` : "0");
