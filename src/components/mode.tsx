"use client";
import { createContext, use, useCallback, useState, type ReactNode } from "react";
import type { Mode } from "@/lib/types";
import { Moon, Sun } from "./icons";

const Ctx = createContext<{ mode: Mode; set: (m: Mode) => void }>({ mode: "light", set: () => {} });
export const useMode = () => use(Ctx);

export function ModeProvider({ initial, children }: { initial: Mode; children: ReactNode }) {
  const [mode, setMode] = useState(initial);
  const set = useCallback((m: Mode) => {
    document.documentElement.dataset.theme = m;
    document.cookie = `theme=${m}; path=/; max-age=31536000; samesite=lax`;
    setMode(m);
  }, []);
  return <Ctx value={{ mode, set }}>{children}</Ctx>;
}

/** Shows every page on screen, and the site itself, in light or dark. */
export function ModeSwitch() {
  const { mode, set } = useMode();
  return (
    <div className="seg" role="group" aria-label="Show pages in">
      <button type="button" aria-pressed={mode === "light"} onClick={() => set("light")}>Light</button>
      <button type="button" aria-pressed={mode === "dark"} onClick={() => set("dark")}>Dark</button>
    </div>
  );
}

/** The same switch as one button, for the header. */
export function ModeButton() {
  const { mode, set } = useMode(), other = mode === "dark" ? "light" : "dark";
  return <button type="button" className="mode" aria-label={`Switch to ${other} mode`} onClick={() => set(other)}>{mode === "dark" ? <Sun /> : <Moon />}</button>;
}
