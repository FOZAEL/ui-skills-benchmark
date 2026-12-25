"use client";
import { useState } from "react";
import { Copy } from "./icons";

export function CopyButton({ text }: { text: string }) {
  const [label, setLabel] = useState("Copy");
  const copy = async () => {
    const ok = await navigator.clipboard?.writeText(text).then(() => true, () => false);
    setLabel(ok ? "Copied" : "Select and copy");
    setTimeout(() => setLabel("Copy"), 2500);
  };
  return <button type="button" className="btn small" onClick={copy}><Copy /><span aria-live="polite">{label}</span></button>;
}
