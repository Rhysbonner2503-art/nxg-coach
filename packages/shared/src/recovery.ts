export type WearableDay = {
  readiness?: number | null;
  sleepScore?: number | null;
  sleepHours?: number | null;
  hrvMs?: number | null;
  restingHr?: number | null;
  steps?: number | null;
  tempDeviation?: number | null;
};

export type AppleDay = {
  sleepHours?: number | null;
  restingHr?: number | null;
  steps?: number | null;
};

export type RecoveryDay = WearableDay & {
  sleepSource: "oura" | "apple-health" | "health-connect" | null;
  stepsSource: "oura" | "apple-health" | "health-connect" | null;
  hrvSource: "oura" | null;
};

/** Prefer Oura for sleep, HRV, readiness and resting heart rate. Steps come from one source so they are not added together. */
export function mergeWearables(oura: WearableDay | null, apple: AppleDay | null, appleSource: "apple-health" | "health-connect" = "apple-health"): RecoveryDay {
  const sleepFromOura = oura?.sleepHours != null || oura?.sleepScore != null;
  const stepsFromOura = oura?.steps != null;
  return {
    readiness: oura?.readiness ?? null,
    sleepScore: oura?.sleepScore ?? null,
    sleepHours: oura?.sleepHours != null ? oura.sleepHours : (apple?.sleepHours ?? null),
    hrvMs: oura?.hrvMs ?? null,
    restingHr: oura?.restingHr != null ? oura.restingHr : (apple?.restingHr ?? null),
    steps: stepsFromOura ? oura?.steps ?? null : (apple?.steps ?? null),
    tempDeviation: oura?.tempDeviation ?? null,
    sleepSource: sleepFromOura ? "oura" : apple?.sleepHours != null ? appleSource : null,
    stepsSource: stepsFromOura ? "oura" : apple?.steps != null ? appleSource : null,
    hrvSource: oura?.hrvMs != null ? "oura" : null,
  };
}

export function ouraMode(env: Record<string, string | undefined>): "live" | "mock" {
  return env.OURA_CLIENT_ID?.trim() && env.OURA_CLIENT_SECRET?.trim() ? "live" : "mock";
}

export function ouraAuthorizeUrl(env: Record<string, string | undefined>, redirectUri: string, state: string): string | null {
  if (ouraMode(env) !== "live") return null;
  const params = new URLSearchParams({
    response_type: "code",
    client_id: env.OURA_CLIENT_ID!.trim(),
    redirect_uri: redirectUri,
    scope: "daily personal heartrate",
    state,
  });
  return `https://cloud.ouraring.com/oauth/authorize?${params.toString()}`;
}

export function parseOuraDay(input: {
  readiness?: number | null;
  temperatureDeviation?: number | null;
  sleepScore?: number | null;
  sleepSeconds?: number | null;
  hrvMs?: number | null;
  restingHr?: number | null;
  steps?: number | null;
}): WearableDay {
  const hours = input.sleepSeconds == null ? null : Math.round((input.sleepSeconds / 3600) * 10) / 10;
  return {
    readiness: input.readiness ?? null,
    sleepScore: input.sleepScore ?? null,
    sleepHours: hours,
    hrvMs: input.hrvMs ?? null,
    restingHr: input.restingHr ?? null,
    steps: input.steps ?? null,
    tempDeviation: input.temperatureDeviation ?? null,
  };
}
