import Link from "next/link";

export default function NotFound() {
  return <main className="wrap says-one"><h1>This page is not here</h1><p className="lead">The link may be old, or the skill may have been taken down.</p><div className="tools"><Link className="btn primary" href="/">Go to the home page</Link><Link className="btn" href="/skills">Browse skills</Link></div></main>;
}
