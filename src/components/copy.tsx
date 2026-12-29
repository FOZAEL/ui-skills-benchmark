"use client";
import { useState } from "react";

export function CopyButton({ text }: { text: string }) {
  const [label, setLabel] = useState("Copy");
  const copy = async () => {
    const ok = await navigator.clipboard?.writeText(text).then(() => true, () => false);
    setLabel(ok ? "Copied" : "Select and copy");
    setTimeout(() => setLabel("Copy"), 2500);
  };
  return <button type="button" onClick={copy}><span aria-live="polite">{label}</span></button>;
}
