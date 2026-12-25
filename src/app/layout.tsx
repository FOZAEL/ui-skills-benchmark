import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { ModeProvider } from "@/components/mode";
import { setting } from "@/lib/db";
import "./globals.css";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const name = setting("site_name");
  return {
    title: { default: `${name}: what a design skill really changes`, template: `%s | ${name}` },
    description: "Every UI/UX skill gets the same prompts on the same AI models. Compare the pages they make, or vote on them blind.",
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const mode = (await cookies()).get("theme")?.value === "dark" ? "dark" : "light";
  return (
    <html lang="en" data-theme={mode} className={`${GeistSans.variable} ${GeistMono.variable}`} suppressHydrationWarning>
      <body><ModeProvider initial={mode}>{children}</ModeProvider></body>
    </html>
  );
}
