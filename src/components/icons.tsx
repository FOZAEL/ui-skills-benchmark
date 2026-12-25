const line = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, width: 16, height: 16, viewBox: "0 0 16 16" } as const;
export const Search = () => <svg {...line}><circle cx="7" cy="7" r="4.6" /><path d="M10.5 10.5 14 14" /></svg>;
export const Sun = () => <svg {...line}><circle cx="8" cy="8" r="2.9" /><path d="M8 1.2v1.3M8 13.5v1.3M1.2 8h1.3M13.5 8h1.3M3.2 3.2l.9.9M11.9 11.9l.9.9M12.8 3.2l-.9.9M4.1 11.9l-.9.9" /></svg>;
export const Moon = () => <svg {...line}><path d="M13.7 9.9A6.2 6.2 0 0 1 6.1 2.3a6.2 6.2 0 1 0 7.6 7.6Z" /></svg>;
export const Enlarge = () => <svg {...line}><path d="M9.5 2.5h4v4M6.5 13.5h-4v-4M13.5 2.5 9 7M2.5 13.5 7 9" /></svg>;
export const Copy = () => <svg {...line}><rect x="5.5" y="5.5" width="8" height="8" rx="1.5" /><path d="M3.5 10.5h-1v-8h8v1" /></svg>;
export const Down = () => <svg {...line} width={10} height={10} viewBox="0 0 10 10"><path d="M2 3.6 5 6.8 8 3.6" /></svg>;
export const Grip = () => <svg width="20" height="12" viewBox="0 0 20 12" fill="none" stroke="#0E1116" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 1 1 6l5 5M14 1l5 5-5 5" /></svg>;
export const Mark = ({ size = 26, left = "var(--ink)", right = "var(--mark)" }) => (
  <svg aria-hidden width={size} height={size} viewBox="0 0 26 26" style={{ flex: "none" }}>
    <path d="M12 0v26H7.5A7.5 7.5 0 0 1 0 18.5v-11A7.5 7.5 0 0 1 7.5 0Z" fill={left} />
    <path d="M14 0h4.5A7.5 7.5 0 0 1 26 7.5v11a7.5 7.5 0 0 1-7.5 7.5H14Z" fill={right} />
  </svg>
);
