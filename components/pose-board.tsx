"use client";

import { useState } from "react";
import { PoseFigure } from "@/components/ui";

type Frame = { svg?: string | null; image?: string | null; href?: string | null };
export type PoseShot = {
  pose: string;
  label: string;
  current?: Frame;
  previous?: Frame;
  currentCaption: string;
  previousCaption: string;
};

export function PoseBoard({ shots }: { shots: PoseShot[] }) {
  const [index, setIndex] = useState(0);
  const [start, setStart] = useState<number | null>(null);
  const shot = shots[index] ?? shots[0];
  function move(delta: number) {
    setIndex((value) => (value + delta + shots.length) % shots.length);
  }
  if (!shot) return null;
  return (
    <section
      className="card stack"
      onTouchStart={(event) => setStart(event.changedTouches[0]?.clientX ?? null)}
      onTouchEnd={(event) => {
        if (start == null) return;
        const dx = (event.changedTouches[0]?.clientX ?? start) - start;
        if (dx > 48) move(-1);
        if (dx < -48) move(1);
        setStart(null);
      }}
    >
      <div className="posetabs" role="tablist" aria-label="Pose">
        {shots.map((item, itemIndex) => (
          <button key={item.pose} type="button" className={itemIndex === index ? "btn primary" : "btn"} onClick={() => setIndex(itemIndex)}>{item.label}</button>
        ))}
      </div>
      <div className="photo-pair">
        <div>
          <p className="note">{shot.currentCaption}</p>
          <PoseFigure svg={shot.current?.svg} image={shot.current?.image} href={shot.current?.href} label={`${shot.label} this week`} />
        </div>
        <div>
          <p className="note">{shot.previousCaption}</p>
          <PoseFigure svg={shot.previous?.svg} image={shot.previous?.image} href={shot.previous?.href} label={`${shot.label} previous week`} />
        </div>
      </div>
      <p className="note">Swipe the photos, or tap Front, Side or Back.</p>
    </section>
  );
}

export function CloseFill() {
  return (
    <button
      type="button"
      className="btn"
      onClick={(event) => {
        const close = event.currentTarget.form?.elements.namedItem("close");
        if (close instanceof HTMLTextAreaElement) {
          close.value = "Same plan next week. Same lighting, same spot, and the numbers will tell the story.";
        }
      }}
    >
      Use a clean close
    </button>
  );
}
