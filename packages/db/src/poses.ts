export type Pose = "front" | "side" | "back";

/** Studio-style placeholder. A filled shape, not a photo of a real person. */
export function poseSvg(pose: Pose, scale = 1): string {
  const width = pose === "side" ? 54 : 92;
  const tone = pose === "back" ? "#c4a484" : pose === "side" ? "#d7b89a" : "#e4c2a0";
  const shirt = pose === "back" ? "#6d7c8a" : pose === "side" ? "#8a6a4a" : "#3d4c5c";
  const label = pose[0].toUpperCase() + pose.slice(1);
  const turn = pose === "side" ? 8 : 0;
  const bulk = Math.round(width * scale);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 440">
  <defs>
    <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#d9d3c8"/>
      <stop offset="1" stop-color="#b7b0a4"/>
    </linearGradient>
  </defs>
  <rect width="360" height="440" fill="url(#wall)"/>
  <rect y="310" width="360" height="130" fill="#8d8680"/>
  <g transform="translate(180 40) rotate(${turn})" fill="${tone}">
    <ellipse cx="0" cy="28" rx="18" ry="22"/>
    <rect x="${-bulk / 2}" y="52" width="${bulk}" height="118" rx="28" fill="${shirt}"/>
    <rect x="${-bulk / 2 - 16}" y="62" width="18" height="78" rx="9"/>
    <rect x="${bulk / 2 - 2}" y="62" width="18" height="78" rx="9"/>
    <rect x="${-bulk / 2 + 8}" y="164" width="${Math.round(bulk * 0.34)}" height="120" rx="12"/>
    <rect x="${Math.round(bulk * 0.08)}" y="164" width="${Math.round(bulk * 0.34)}" height="120" rx="12"/>
  </g>
  <text x="20" y="40" fill="#3a342c" font-size="32" font-family="Georgia, serif">DEMO</text>
  <text x="180" y="414" text-anchor="middle" fill="#3a342c" font-size="20" font-family="Georgia, serif">${label} · not a real person</text>
</svg>`;
}
