"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <main className="wrap page" style={{ paddingTop: 120 }}><h1>Something went wrong</h1><p className="sub">The page did not load. Trying again usually helps.</p><div className="tools"><button type="button" className="btn primary" onClick={reset}>Try again</button></div></main>;
}
