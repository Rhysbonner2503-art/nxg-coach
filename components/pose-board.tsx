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
  currentDate?: string;
  previousDate?: string;
};

export function PoseBoard({ shots }: { shots: PoseShot[] }) {
  const [index, setIndex] = useState(0);
  const [start, setStart] = useState<number | null>(null);
  const [zoom, setZoom] = useState<{ frame?: Frame; caption: string } | null>(null);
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
          {shot.currentDate ? <p className="note">{shot.currentDate}</p> : null}
          <button type="button" className="shot shotframe" onClick={() => setZoom({ frame: shot.current, caption: `${shot.currentCaption} · ${shot.currentDate ?? shot.label}` })}>
            <PoseFigure svg={shot.current?.svg} image={shot.current?.image} href={shot.current?.href} label={`${shot.label} this week`} />
            {shot.previous?.href || shot.previous?.image?.startsWith("/") ? <img className="pose ghost" src={shot.previous.href || shot.previous.image || ""} alt="" /> : null}
          </button>
        </div>
        <div>
          <p className="note">{shot.previousCaption}</p>
          {shot.previousDate ? <p className="note">{shot.previousDate}</p> : null}
          <button type="button" className="shot" onClick={() => setZoom({ frame: shot.previous, caption: `${shot.previousCaption} · ${shot.previousDate ?? shot.label}` })}>
            <PoseFigure svg={shot.previous?.svg} image={shot.previous?.image} href={shot.previous?.href} label={`${shot.label} previous week`} />
          </button>
        </div>
      </div>
      <p className="note">Tap a photo to open it. Swipe, or use Front, Side and Back.</p>
      {zoom ? (
        <div className="lightbox" role="dialog" aria-label={zoom.caption} onClick={() => setZoom(null)}>
          <p className="note">{zoom.caption}</p>
          <PoseFigure svg={zoom.frame?.svg} image={zoom.frame?.image} href={zoom.frame?.href} label={zoom.caption} />
          <button type="button" className="btn" onClick={() => setZoom(null)}>Close</button>
        </div>
      ) : null}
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
