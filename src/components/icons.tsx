import type { Logo } from "@/lib/types";

const line = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, width: 16, height: 16, viewBox: "0 0 16 16" } as const;
export const Sun = () => <svg {...line} width={20} height={20} strokeWidth={1.5}><circle cx="8" cy="8" r="2.9" /><path d="M8 1.2v1.3M8 13.5v1.3M1.2 8h1.3M13.5 8h1.3M3.2 3.2l.9.9M11.9 11.9l.9.9M12.8 3.2l-.9.9M4.1 11.9l-.9.9" /></svg>;
export const Moon = () => <svg {...line} width={20} height={20} strokeWidth={1.5}><path d="M13.7 9.9A6.2 6.2 0 0 1 6.1 2.3a6.2 6.2 0 1 0 7.6 7.6Z" /></svg>;
export const Down = () => <svg {...line} width={10} height={10} viewBox="0 0 10 10"><path d="M2 3.6 5 6.8 8 3.6" /></svg>;
export const Arrow = () => <svg {...line} className="arrow" width={24} height={24}><path d="M2.5 8h11M9 3.5 13.5 8 9 12.5" /></svg>;
/** Marks the text that was typed to the AI. */
export const PromptIcon = ({ size = 24 }) => <svg {...line} width={size} height={size}><path d="M3 4l4 4-4 4M8.5 12H13" /></svg>;
export const Grip = () => <svg width="24" height="14" viewBox="0 0 20 12" fill="none" stroke="#111" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 1 1 6l5 5M14 1l5 5-5 5" /></svg>;

const LEFT = "M12 0v26H7.5A7.5 7.5 0 0 1 0 18.5v-11A7.5 7.5 0 0 1 7.5 0Z", RIGHT = "M14 0h4.5A7.5 7.5 0 0 1 26 7.5v11a7.5 7.5 0 0 1-7.5 7.5H14Z";
/** The site's logo. With `only`, the other half fades, which shows a side of the slider. */
export const Mark = ({ size = 30, only, label }: { size?: number; only?: "left" | "right"; label?: string }) => (
  <svg {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} width={size} height={size} viewBox="0 0 26 26" fill="currentColor" style={{ flex: "none" }}>
    <path d={LEFT} opacity={only === "right" ? 0.3 : undefined} /><path d={RIGHT} opacity={only === "left" ? 0.3 : undefined} />
  </svg>
);

const LOGOS: Record<Logo, string> = {
  anthropic: "M17.3041 3.541h-3.6718l6.696 16.918H24Zm-10.6082 0L0 20.459h3.7442l1.3693-3.5527h7.0052l1.3693 3.5528h3.7442L10.5363 3.5409Zm-.3712 10.2232 2.2914-5.9456 2.2914 5.9456Z",
  github: "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12",
};
/** Anthropic's mark, or GitHub's for authors whose skill lives there. */
export const AuthorLogo = ({ logo }: { logo: Logo }) => (
  <svg {...(logo === "github" ? { role: "img", "aria-label": "On GitHub," } : { "aria-hidden": true })} width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d={LOGOS[logo]} /></svg>
);
