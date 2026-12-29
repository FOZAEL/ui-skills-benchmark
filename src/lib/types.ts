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

/** Whose mark stands next to a skill's author. */
export type Logo = "anthropic" | "github";
export type BoardSkill = { slug: string; name: string; author: string; logo?: Logo; baseline: boolean; lift: number | null; votes: number };
export type BoardModel = { slug: string; name: string; maker: string };
export type BoardType = { slug: string; name: string; prompt: string };
/** Everything the tables need. shots is keyed by "skill/model/type" slugs. */
export type Board = { skills: BoardSkill[]; models: BoardModel[]; types: BoardType[]; shots: Record<string, Shot> };
export const slot = (skill: string, model: string, type: string) => `${skill}/${model}/${type}`;
const COUNTS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
/** Small counts read better as words inside a sentence. */
export const words = (n: number) => COUNTS[n] ?? n.toLocaleString("en-US");
export const plural = (n: number, one: string, more = `${one}s`) => `${words(n)} ${n === 1 ? one : more}`;
export const sentence = (s: string) => s[0].toUpperCase() + s.slice(1);
export const signed = (v: number) => (v > 0 ? `+${v}` : v < 0 ? `\u2212${-v}` : "0");
