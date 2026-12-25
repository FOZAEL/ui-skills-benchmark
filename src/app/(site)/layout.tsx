import type { ReactNode } from "react";
import { Footer, Header } from "@/components/chrome";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return <><a className="skip" href="#main">Skip to content</a><Header /><main id="main">{children}</main><Footer /></>;
}
