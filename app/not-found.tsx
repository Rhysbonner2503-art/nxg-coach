import Link from "next/link";

export default function NotFound() {
  return (
    <main className="content">
      <h1 className="h1">That page is not here</h1>
      <p className="lede">The address does not match a screen in Coach App.</p>
      <p><Link href="/clients">Back to clients</Link></p>
    </main>
  );
}
