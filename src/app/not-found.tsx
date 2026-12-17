import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-24 text-center">
      <h1 className="text-5xl font-black gradient-text">404</h1>
      <p className="mt-4 text-muted">Diese Seite gibt es nicht.</p>
      <Link href="/" className="btn btn-ghost mt-8">Zur Startseite</Link>
    </div>
  );
}
