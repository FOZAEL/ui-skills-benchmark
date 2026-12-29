import type { ReactNode } from "react";
import { PromptIcon } from "./icons";

/** The words that were typed to the AI. `line` draws the curve that ties them to the pages under them. */
export function Prompt({ text, note, line, children }: { text: string; note: string; line?: boolean; children?: ReactNode }) {
  const said = <div className="prompt"><span className="mark" aria-hidden><PromptIcon /></span><div><h2>{text}</h2><p>{note}</p></div></div>;
  return line ? <div className="tied"><i aria-hidden />{said}{children}</div> : said;
}
