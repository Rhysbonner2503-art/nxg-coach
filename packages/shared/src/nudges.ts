import { minutesOf } from "./meals.js";

export const ADAPTIVE_CAP = 2;
export const QUIET_LINE = 0.8;
export const LOW_WATER_ML = 500;
export const DEMO_NUDGE_CLOCK = "12:30";

export const PILLARS = ["checkin", "meals", "water", "training", "supplements"] as const;
export type Pillar = (typeof PILLARS)[number];

export const PILLAR_LABEL: Record<Pillar, string> = {
  checkin: "Check-ins",
  meals: "Meals",
  water: "Water",
  training: "Training",
  supplements: "Supplements",
};

export const NUDGE_COPY: Record<Pillar, { title: string; body: string }> = {
  checkin: {
    title: "Check-in overdue",
    body: "Your check-in is overdue. Send it so this week stays comparable.",
  },
  meals: {
    title: "Log today's meals",
    body: "You've not been logging your meals — get today's logged so we can keep your macros dialled in.",
  },
  water: {
    title: "Log your water",
    body: "Haven't logged your water yet today — tap a preset to catch up.",
  },
  training: {
    title: "Log your session",
    body: "No session logged yet — get it ticked off when you're done.",
  },
  supplements: {
    title: "Log your supplements",
    body: "The gut drink and the rest of today's supplements are still unticked.",
  },
};

export type PillarSnapshot = {
  pillar: Pillar;
  /** Share of the last 7 days this habit was hit. 1 when the habit did not apply. */
  rolling: number;
  metToday: boolean;
  applicable: boolean;
};

export type NudgePlan = {
  mode: "quiet" | "paused" | "held" | "nudging";
  headline: string;
  reason: string;
  open: Pillar[];
  sends: Pillar[];
};

export function ratio(hits: number, total: number): number {
  if (total <= 0) return 1;
  return hits / total;
}

export function habitQuiet(row: PillarSnapshot): boolean {
  if (!row.applicable) return true;
  if (row.metToday) return true;
  return row.rolling >= QUIET_LINE;
}

export function inQuietHours(clock: string, wake = "08:00", sleep = "23:00"): boolean {
  const now = minutesOf(clock);
  const start = minutesOf(wake);
  const end = minutesOf(sleep);
  if (now == null || start == null || end == null) return false;
  if (end === start) return false;
  if (end > start) return now < start || now >= end;
  return now >= end && now < start;
}

/** Water and training wait until midday. Supplements are a morning and midday nudge. Meals wait until late morning. */
export function pillarDue(pillar: Pillar, clock: string, wake = "08:00"): boolean {
  const now = minutesOf(clock);
  if (now == null) return false;
  if (pillar === "water" || pillar === "training") return now >= (minutesOf("12:00") ?? 720);
  if (pillar === "meals") return now >= (minutesOf("11:00") ?? 660);
  if (pillar === "supplements") {
    const start = minutesOf(wake) ?? 480;
    const end = minutesOf("15:00") ?? 900;
    return now >= start && now < end;
  }
  return true;
}

export function planNudges(input: {
  pillars: PillarSnapshot[];
  clock: string;
  wake?: string;
  sleep?: string;
  paused?: boolean;
  sentToday?: Pillar[];
}): NudgePlan {
  const wake = input.wake ?? "08:00";
  const sleep = input.sleep ?? "23:00";
  const sent = input.sentToday ?? [];
  if (input.paused) {
    return { mode: "paused", headline: "Paused", reason: "Adaptive nudges are paused for this client.", open: [], sends: [] };
  }
  const behind = input.pillars.filter((row) => !habitQuiet(row));
  const open = behind.filter((row) => pillarDue(row.pillar, input.clock, wake)).map((row) => row.pillar);
  const waiting = behind.filter((row) => !open.includes(row.pillar)).map((row) => row.pillar);
  if (inQuietHours(input.clock, wake, sleep)) {
    const named = open.length ? open : waiting;
    return {
      mode: "held",
      headline: "Quiet hours",
      reason: named.length
        ? `Inside quiet hours, so nothing is sent. After wake this would cover ${named.map((pillar) => PILLAR_LABEL[pillar]).join(" and ")}.`
        : "Inside quiet hours.",
      open,
      sends: [],
    };
  }
  const room = Math.max(0, ADAPTIVE_CAP - sent.length);
  const sends = open.filter((pillar) => !sent.includes(pillar)).slice(0, room);
  if (open.length === 0) {
    const reason = waiting.length
      ? `Quiet for now. ${waiting.map((pillar) => PILLAR_LABEL[pillar]).join(" and ")} ${waiting.length === 1 ? "is" : "are"} behind, and that nudge waits until its window.`
      : "Quiet (consistent — no nudges needed).";
    return { mode: "quiet", headline: "Quiet", reason, open, sends };
  }
  const names = open.map((pillar) => PILLAR_LABEL[pillar]);
  return {
    mode: "nudging",
    headline: open.length === 1 ? `${names[0]} nudge only` : `Nudging ${names.join(" and ")}`,
    reason: open.map((pillar) => NUDGE_COPY[pillar].body).join(" "),
    open,
    sends,
  };
}

/** 401 when the bearer secret is missing or wrong. 200 when it matches. */
export function cronHttpStatus(authorization: string | null, secret: string | undefined): 200 | 401 {
  const expected = secret?.trim() ?? "";
  if (!expected) return 401;
  return authorization === `Bearer ${expected}` ? 200 : 401;
}
