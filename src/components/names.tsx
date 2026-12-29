import type { Logo } from "@/lib/types";
import { AuthorLogo } from "./icons";
import claude from "./logos/claude.svg";
import gemini from "./logos/gemini.svg";

/** The line under a skill's name: whose it is. */
export function By({ who }: { who: { author: string; baseline?: boolean; logo?: Logo } }) {
  if (who.baseline) return <span className="by">The model on its own</span>;
  return who.author ? <span className="by">{who.logo && <AuthorLogo logo={who.logo} />}<span>by {who.author}</span></span> : null;
}

/** The logo of the maker's model family, for the makers we have one for. */
export function ModelLogo({ maker }: { maker?: string }) {
  const src = maker === "Anthropic" ? claude.src : maker === "Google" ? gemini.src : null;
  // eslint-disable-next-line @next/next/no-img-element
  return src && <img className="model-logo" src={src} alt="" width={24} height={24} />;
}
export const ModelName = ({ m }: { m: { name: string; maker: string } }) => <span className="model"><ModelLogo maker={m.maker} /><span>{m.name}</span></span>;
