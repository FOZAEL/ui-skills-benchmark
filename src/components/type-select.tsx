"use client";
import { useRouter } from "next/navigation";

export function TypeSelect({ value, options }: { value: string; options: { name: string; value: string; href: string }[] }) {
  const router = useRouter();
  return (
    <label className="tools mut" style={{ gap: 10, fontSize: 15 }}>Page type
      <select className="field" style={{ width: "auto", minHeight: 46, color: "var(--ink)", fontSize: 15, fontWeight: 500 }} value={value} onChange={(e) => router.push(options.find((o) => o.value === e.target.value)!.href, { scroll: false })}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.name}</option>)}
      </select>
    </label>
  );
}
