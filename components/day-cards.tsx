import { litresLabel } from "@coach/shared";

type Hydration = {
  targetMl: number;
  countFluids: boolean;
  ml: number;
  caffeineMg: number;
  adherence: number;
  averageCaffeine: number;
  cutoff: string;
  note: string;
};

type Recovery = {
  connected: boolean;
  mode: string;
  day: {
    readiness?: number | null;
    sleepScore?: number | null;
    sleepHours?: number | null;
    hrvMs?: number | null;
    restingHr?: number | null;
    steps?: number | null;
    tempDeviation?: number | null;
    sleepSource?: string | null;
    stepsSource?: string | null;
  };
};

export function DayCards({ hydration, recovery }: { hydration: Hydration; recovery: Recovery }) {
  const temp = recovery.day.tempDeviation;
  return (
    <div className="grid2">
      <section className="card stack">
        <p className="kicker">Hydration</p>
        <p className="h2">{litresLabel(hydration.ml)} of {litresLabel(hydration.targetMl)}</p>
        <div className="bar" aria-label="Water toward target"><span style={{ width: `${Math.min(100, Math.round(hydration.adherence * 100))}%` }} /></div>
        <p className="note">{Math.round(hydration.adherence * 100)}% of the water target. {hydration.countFluids ? "Tea, coffee and sugar-free juice count." : "Only plain water counts this week."}</p>
        <p className="note">Caffeine today {hydration.caffeineMg} mg. Average {hydration.averageCaffeine} mg a day this week.</p>
        <p className="note">{hydration.note}</p>
      </section>
      {recovery.connected ? (
        <section className="card stack">
          <p className="kicker">Recovery {recovery.mode === "mock" ? "· sample Oura" : "· Oura"}</p>
          <div className="metrics">
            <div className="stat"><span>Readiness</span><b>{recovery.day.readiness ?? "—"}</b></div>
            <div className="stat"><span>Sleep</span><b>{recovery.day.sleepScore ?? "—"}</b><em>{recovery.day.sleepHours ?? "—"} h</em></div>
            <div className="stat"><span>HRV</span><b>{recovery.day.hrvMs ?? "—"}</b><em>ms</em></div>
            <div className="stat"><span>Resting HR</span><b>{recovery.day.restingHr ?? "—"}</b></div>
            <div className="stat"><span>Steps</span><b>{recovery.day.steps ?? "—"}</b><em>{recovery.day.stepsSource === "oura" ? "Oura" : recovery.day.stepsSource === "apple-health" ? "Apple Health" : recovery.day.stepsSource === "health-connect" ? "Health Connect" : ""}</em></div>
            <div className="stat"><span>Temp</span><b>{temp == null ? "—" : `${temp > 0 ? "+" : ""}${temp}`}</b></div>
          </div>
          <p className="note">Sleep, HRV and readiness prefer Oura. Steps come from one source, so Apple Health is not added on top.</p>
        </section>
      ) : null}
    </div>
  );
}
