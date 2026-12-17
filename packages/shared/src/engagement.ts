export type Band = "good" | "watch" | "behind";

export type EngagementInput = {
  checkinsDue: number;
  checkinsOnTime: number;
  workoutsPlanned: number;
  workoutsLogged: number;
  days: number;
  daysFoodLogged: number;
  daysStepsLogged: number;
  daysWeightLogged: number;
  clientMessages: number;
  appOpens: number;
};

export type EngagementPart = {
  key: string;
  label: string;
  weight: number;
  ratio: number | null;
};

export type Engagement = {
  score: number;
  band: Band;
  parts: EngagementPart[];
};

function rate(numerator: number, denominator: number): number | null {
  if (denominator <= 0) return null;
  return Math.max(0, Math.min(1, numerator / denominator));
}

export function bandFor(score: number): Band {
  if (score >= 80) return "good";
  if (score >= 60) return "watch";
  return "behind";
}

/**
 * Last 4 weeks. A part with nothing to score (no check-ins due, no sessions
 * planned) is left out and the other weights are scaled back up to 100.
 */
export function engagementScore(input: EngagementInput): Engagement {
  const parts: EngagementPart[] = [
    { key: "checkins", label: "Check-ins on time", weight: 25, ratio: rate(input.checkinsOnTime, input.checkinsDue) },
    { key: "workouts", label: "Workouts logged", weight: 20, ratio: rate(input.workoutsLogged, input.workoutsPlanned) },
    { key: "meals", label: "Days with food logged", weight: 15, ratio: rate(input.daysFoodLogged, input.days) },
    { key: "steps", label: "Days with steps", weight: 10, ratio: rate(input.daysStepsLogged, input.days) },
    { key: "weight", label: "Days with weight", weight: 10, ratio: rate(input.daysWeightLogged, input.days) },
    {
      key: "messages",
      label: "Messages to the coach",
      weight: 10,
      ratio: input.days > 0 ? Math.max(0, Math.min(1, input.clientMessages / 4)) : null,
    },
    { key: "presence", label: "Days the app was opened", weight: 10, ratio: rate(input.appOpens, input.days) },
  ];
  const active = parts.filter((part) => part.ratio != null);
  const weightSum = active.reduce((sum, part) => sum + part.weight, 0);
  const score = weightSum === 0 ? 0 : Math.round((active.reduce((sum, part) => sum + part.weight * (part.ratio as number), 0) / weightSum) * 100);
  return { score, band: bandFor(score), parts };
}

export type RiskFlag = { id: string; label: string };

export function riskFlags(input: {
  missedStreak: number;
  silentDays: number;
  engagementBand: Band;
  daysSinceWeight: number | null;
  missedAfter?: number;
  silentAfter?: number;
}): RiskFlag[] {
  const missedAfter = input.missedAfter ?? 2;
  const silentAfter = input.silentAfter ?? 14;
  const flags: RiskFlag[] = [];
  if (input.missedStreak >= missedAfter) {
    flags.push({ id: "missed", label: `${input.missedStreak} check-ins missed in a row` });
  }
  if (input.silentDays >= silentAfter) {
    flags.push({ id: "silent", label: `No activity for ${input.silentDays} days` });
  }
  if (input.engagementBand === "behind") {
    flags.push({ id: "engagement", label: "Engagement is behind" });
  }
  if (input.daysSinceWeight != null && input.daysSinceWeight >= 7) {
    flags.push({ id: "weight", label: "Weight not logged for 7 days" });
  }
  return flags;
}
