"use client";
import { useRouter } from "next/navigation";

export function TypeSelect({ value, options }: { value: string; options: { name: string; value: string; href: string }[] }) {
  const router = useRouter();
  return (
    <select className="field type-select" aria-label="Page type" value={value} onChange={(e) => router.push(options.find((o) => o.value === e.target.value)!.href, { scroll: false })}>
      {options.map((o) => <option key={o.value} value={o.value}>{o.name}</option>)}
    </select>
  );
}
