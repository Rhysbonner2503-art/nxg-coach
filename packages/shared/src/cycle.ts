import { addDays, daysBetween } from "./dates.js";

export const CYCLE_PHASES = ["Menstrual", "Follicular", "Ovulation", "Luteal"] as const;
export type CyclePhase = (typeof CYCLE_PHASES)[number];

export const TOTM_MESSAGE =
  "Lead-up to your period — a 1–2 kg water-weight climb is completely normal right now and is not fat gain.";

export type PhaseGuide = {
  phase: CyclePhase;
  happening: string;
  energy: string;
  training: string;
  hunger: string;
  recovery: string;
  scale: string;
};

export const PHASE_GUIDES: PhaseGuide[] = [
  {
    phase: "Menstrual",
    happening: "The lining is leaving. Day 1 is the first day of bleeding.",
    energy: "Energy is often lower for the first day or two, then starts to lift.",
    training: "Keep the session, and drop a set or the load if it feels heavy. This is not the week to chase a personal best.",
    hunger: "Appetite can be quiet at the start and come back as bleeding eases.",
    recovery: "Sleep and soreness matter more than usual. A shorter session still counts.",
    scale: "The scale often drops back once the lead-up water shifts. That drop is water, not a crash diet working overnight.",
  },
  {
    phase: "Follicular",
    happening: "Oestrogen is rising after the bleed. This is usually the steadier part of the month.",
    energy: "Energy tends to climb. Training can feel more willing.",
    training: "A sensible week to push the main lifts, as long as the plan already calls for it.",
    hunger: "Hunger is usually more even. Stick to the written meals.",
    recovery: "Recovery is often kinder. Soreness should settle on the normal schedule.",
    scale: "The scale is usually calmer here. Judge the week, not one morning.",
  },
  {
    phase: "Ovulation",
    happening: "An egg is released around the middle of the cycle. A short window, not a whole week.",
    energy: "Many people feel their brightest here. Some feel a one-day dip.",
    training: "Strength can peak. Use it for the session that is already written, not an extra one.",
    hunger: "Hunger can dip or spike for a day. Either is normal.",
    recovery: "Recovery is usually fine. A twinge on one side can just be ovulation.",
    scale: "Weight rarely does anything dramatic. A small bump for a day is water.",
  },
  {
    phase: "Luteal",
    happening: "Progesterone takes over after ovulation. The late part of this phase is the lead-up to the period.",
    energy: "Energy can fade, especially in the last week. That is the hormone shift, not a failed week.",
    training: "Strength can feel uneven. Hit the session, and leave a rep in the tank if the bar feels slow.",
    hunger: "Hunger and cravings often rise. The plan already has food in it. Eat those meals before you add extras.",
    recovery: "Sleep can be lighter and soreness can linger. Keep steps in, and do not add extra cardio to 'fix' the scale.",
    scale: "In the last few days the scale can climb 1–2 kg from water. It is not fat gain, and it usually leaves once the period starts.",
  },
];

export type CycleInput = {
  today: string;
  lastStart: string;
  cycleLength?: number;
  periodLength?: number;
  optedIn: boolean;
};

export type CycleStatus = {
  phase: CyclePhase;
  cycleDay: number;
  cycleLength: number;
  periodLength: number;
  daysUntilPeriod: number;
  nextStart: string;
  leadUp: boolean;
  message: string | null;
  guide: PhaseGuide;
};

export function clampCycle(cycleLength = 28, periodLength = 5): { cycleLength: number; periodLength: number } {
  const cycle = Math.min(45, Math.max(21, Math.round(cycleLength) || 28));
  const period = Math.min(10, Math.max(2, Math.round(periodLength) || 5));
  return { cycleLength: cycle, periodLength: Math.min(period, cycle - 8) };
}

export function cycleStatus(input: CycleInput): CycleStatus | null {
  if (!input.optedIn || !/^\d{4}-\d{2}-\d{2}$/.test(input.lastStart) || !/^\d{4}-\d{2}-\d{2}$/.test(input.today)) return null;
  const { cycleLength, periodLength } = clampCycle(input.cycleLength, input.periodLength);
  const elapsed = daysBetween(input.lastStart, input.today);
  if (elapsed < 0) return null;
  const cycleDay = (elapsed % cycleLength) + 1;
  const daysUntilPeriod = cycleLength - cycleDay + 1;
  const nextStart = addDays(input.today, daysUntilPeriod === cycleLength ? cycleLength : daysUntilPeriod);
  const ovulation = cycleLength - 14;
  let phase: CyclePhase = "Luteal";
  if (cycleDay <= periodLength) phase = "Menstrual";
  else if (cycleDay >= ovulation - 1 && cycleDay <= ovulation + 1) phase = "Ovulation";
  else if (cycleDay < ovulation - 1) phase = "Follicular";
  const leadUp = daysUntilPeriod >= 3 && daysUntilPeriod <= 7;
  const guide = PHASE_GUIDES.find((item) => item.phase === phase) ?? PHASE_GUIDES[3];
  return {
    phase,
    cycleDay,
    cycleLength,
    periodLength,
    daysUntilPeriod,
    nextStart,
    leadUp,
    message: leadUp ? TOTM_MESSAGE : null,
    guide,
  };
}

export function leadUpOn(date: string, input: Omit<CycleInput, "today">): boolean {
  return cycleStatus({ ...input, today: date })?.leadUp ?? false;
}
