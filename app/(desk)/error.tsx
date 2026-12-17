"use client";

export default function DeskError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card stack">
      <h1 className="h1">That page hit a problem</h1>
      <p>{error.message}</p>
      <button className="btn" type="button" onClick={reset}>Try again</button>
    </div>
  );
}
