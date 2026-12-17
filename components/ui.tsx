import { formatPretty, macroSplit } from "@coach/shared";

export function Pill({ children, tone }: { children: React.ReactNode; tone?: string }) {
  return <span className={`pill ${tone ?? ""}`}>{children}</span>;
}

export function statusTone(status: string): string {
  if (status === "good" || status === "submitted" || status === "reviewed" || status === "active") return status === "active" ? "good" : status;
  if (status === "watch" || status === "due" || status === "draft" || status === "invited") return status === "invited" ? "due" : status;
  if (status === "behind" || status === "overdue" || status === "inactive") return status === "inactive" ? "overdue" : status;
  return "";
}

export function kg(value: number | null | undefined, digits = 1): string {
  if (value == null || Number.isNaN(value)) return "—";
  return `${value.toFixed(digits)} kg`;
}

export function signed(value: number | null | undefined, unit: string, digits = 1): string {
  if (value == null || Number.isNaN(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(digits)} ${unit}`;
}

export function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return <span className="note">—</span>;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const d = values.map((value, index) => {
    const x = (index / (values.length - 1)) * 96;
    const y = 28 - ((value - min) / span) * 24;
    return `${index ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  return (
    <svg className="spark" viewBox="0 0 96 32" width="96" height="32" aria-hidden>
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function Ring({ value, label }: { value: number | null; label: string }) {
  const pct = value == null || Number.isNaN(value) ? 0 : Math.max(0, Math.min(100, value));
  const tone = pct >= 80 ? "#3DDC97" : pct >= 50 ? "#E6A15C" : "#E15B4A";
  const radius = 18;
  const circ = 2 * Math.PI * radius;
  const dash = (pct / 100) * circ;
  return (
    <div className="ring" title={label}>
      <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden>
        <circle cx="24" cy="24" r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="4" />
        <circle cx="24" cy="24" r={radius} fill="none" stroke={tone} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${dash} ${circ - dash}`} transform="rotate(-90 24 24)" />
        <text x="24" y="27" textAnchor="middle" fill="#F3F5F8" fontSize="11">{value == null ? "—" : Math.round(pct)}</text>
      </svg>
      <span>{label}</span>
    </div>
  );
}

export function MacroBar({ protein, carbs, fat }: { protein: number; carbs: number; fat: number }) {
  const split = macroSplit({ protein, carbs, fat, fibre: 0, kcal: 0 });
  return (
    <div className="bar" title="Protein, carbs, fat by calorie share">
      <span style={{ width: `${split.protein * 100}%` }} />
      <span style={{ width: `${split.carbs * 100}%` }} />
      <span style={{ width: `${split.fat * 100}%` }} />
    </div>
  );
}

export function Macros({ protein, carbs, fat, fibre, kcal }: { protein: number; carbs: number; fat: number; fibre?: number; kcal: number }) {
  return (
    <div className="macro">
      <div><i>Protein</i><b>{protein.toFixed(1)}</b></div>
      <div><i>Carbs</i><b>{carbs.toFixed(1)}</b></div>
      <div><i>Fat</i><b>{fat.toFixed(1)}</b></div>
      {fibre != null ? <div><i>Fibre</i><b>{fibre.toFixed(1)}</b></div> : null}
      <div><i>kcal</i><b>{Math.round(kcal)}</b></div>
    </div>
  );
}

export function Trend({ points, unit, bands = [] }: { points: { date: string; value: number | null }[]; unit: string; bands?: string[] }) {
  const usable = points.filter((point) => point.value != null).slice(-70);
  if (usable.length < 2) return <p className="empty">Not enough numbers for a graph yet.</p>;
  const values = usable.map((point) => point.value as number);
  const average = usable.map((_, index) => {
    const slice = values.slice(Math.max(0, index - 6), index + 1);
    return slice.reduce((sum, value) => sum + value, 0) / slice.length;
  });
  const min = Math.min(...values, ...average);
  const max = Math.max(...values, ...average);
  const span = max - min || 1;
  const width = 640;
  const height = 200;
  const left = 54;
  const x = (index: number) => (index / (usable.length - 1)) * (width - left - 12) + left;
  const y = (value: number) => height - 36 - ((value - min) / span) * (height - 56);
  const path = (series: number[]) => series.map((value, index) => `${index ? "L" : "M"}${x(index).toFixed(1)},${y(value).toFixed(1)}`).join(" ");
  const ticks = [max, min + span / 2, min];
  const label = (value: number) => unit === "kg" || unit === "cm" || unit === "h" ? value.toFixed(1) : String(Math.round(value));
  return (
    <figure className="card" style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label={`Trend in ${unit}`}>
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={left} x2={width - 8} y1={y(tick)} y2={y(tick)} stroke="rgba(255,255,255,0.08)" />
          </g>
        ))}
        {usable.map((point, index) => bands.includes(point.date) ? (
          <rect key={point.date} x={x(index) - 6} y={16} width={12} height={height - 48} fill="rgba(230,161,92,0.28)" />
        ) : null)}
        <defs>
          <linearGradient id={`fill-${unit}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7ED0FF" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#7ED0FF" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${path(values)} L${x(values.length - 1).toFixed(1)},${height - 36} L${x(0).toFixed(1)},${height - 36} Z`} fill={`url(#fill-${unit})`} stroke="none" />
        <path d={path(values)} fill="none" stroke="#7ED0FF" strokeWidth="2" />
        <path d={path(average)} fill="none" stroke="#3DDC97" strokeWidth="2.5" />
      </svg>
      <figcaption className="note">
        <span className="num">{label(max)} {unit}</span>
        {" · "}
        <span className="num">{label(min)} {unit}</span>
        {" · "}
        {formatPretty(usable[0].date)} – {formatPretty(usable.at(-1)?.date ?? "")}. Ice is each day. Emerald is the 7-day average.{bands.length ? " Amber marks the lead-up to a period." : ""}
      </figcaption>
    </figure>
  );
}

export function PoseFigure({ svg, image, href, label }: { svg?: string | null; image?: string | null; href?: string | null; label: string }) {
  const path = href || (image?.startsWith("/") ? image : null);
  if (path) return <img className="pose" src={path} alt={label} />;
  if (image && image.startsWith("data:image/") && !image.startsWith("data:image/svg")) return <img className="pose" src={image} alt={label} />;
  if (svg && svg.trimStart().startsWith("<svg") && svg.length < 20_000 && !/script|foreignObject|on[a-z]+\s*=/i.test(svg)) {
    return <img className="pose" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`} alt={label} />;
  }
  return <div className="pose" style={{ display: "grid", placeItems: "center", color: "#b3a794" }}>{label}</div>;
}

export function TotmNote({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div className="callout">
      <strong>A normal shift</strong>
      <p>{message}</p>
    </div>
  );
}

export function PageIntro({ title, lede, children }: { title: string; lede?: string; children?: React.ReactNode }) {
  return (
    <div className="spread">
      <div>
        <h1 className="h1">{title}</h1>
        {lede ? <p className="lede">{lede}</p> : null}
      </div>
      <div className="row">{children}</div>
    </div>
  );
}
