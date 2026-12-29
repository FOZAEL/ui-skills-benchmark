import type { ReactNode } from "react";
import { Footer, Header } from "@/components/chrome";
import { Dock } from "@/components/nav";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return <><a className="skip" href="#main">Skip to content</a><Header /><main id="main">{children}<Dock /></main><Footer /></>;
}
