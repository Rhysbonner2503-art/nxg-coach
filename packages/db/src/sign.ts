import { createHmac, timingSafeEqual } from "node:crypto";

export function mediaSecret(): string {
  const configured = process.env.MEDIA_SIGNING_SECRET?.trim();
  if (configured) return configured;
  const holder = globalThis as unknown as { coachMediaSecret?: string };
  holder.coachMediaSecret ??= createHmac("sha256", "coach-app-dev").update(String(process.pid)).digest("hex");
  return holder.coachMediaSecret;
}

export function signMedia(id: string, expiresAt: number, secret = mediaSecret()): string {
  return createHmac("sha256", secret).update(`${id}.${expiresAt}`).digest("hex");
}

export function verifyMedia(id: string, expiresAt: number, signature: string, secret = mediaSecret(), now = Date.now()): boolean {
  if (!secret || !signature || expiresAt * 1000 < now) return false;
  const expected = signMedia(id, expiresAt, secret);
  const left = Buffer.from(expected);
  const right = Buffer.from(signature);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function sameHex(expected: string, given: string): boolean {
  if (!expected || expected.length !== given.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(given));
}

export function webhookTrusted(raw: string, header: string | null, secret: string): boolean {
  if (!secret || !header) return false;
  if (header.startsWith("t=")) {
    const parts = Object.fromEntries(header.split(",").map((piece) => {
      const [name, value] = piece.split("=");
      return [name, value ?? ""];
    }));
    const expected = createHmac("sha256", secret).update(`${parts.t}.${raw}`).digest("hex");
    return sameHex(expected, parts.v1 ?? "");
  }
  return sameHex(createHmac("sha256", secret).update(raw).digest("hex"), header);
}

export function mediaUrl(id: string, seconds = 600, secret = mediaSecret()): string {
  const expiresAt = Math.floor(Date.now() / 1000) + seconds;
  const signature = signMedia(id, expiresAt, secret);
  return `/api/media/${id}?exp=${expiresAt}&sig=${signature}`;
}
