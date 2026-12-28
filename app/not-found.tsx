import Link from "next/link";

export const metadata = { title: "Page not found · BriefReady" };

export default function NotFound() {
  return (
    <main className="lost">
      <span className="logo" aria-hidden="true">B</span>
      <h1>This page doesn’t exist</h1>
      <p>Your saved briefs are safe in this browser.</p>
      <Link className="button primary" href="/">Go to BriefReady</Link>
    </main>
  );
}
