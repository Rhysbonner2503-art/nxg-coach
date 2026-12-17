import { assertCanMutate, assertCanReadClient, assertCoach } from "@coach/shared";
import { all, get, nid, run, type DB } from "./sql.js";
import { ValidationError, type Session } from "./store.js";

export type Marker = {
  id: string;
  kind: "blood_pressure" | "bloodwork";
  taken_on: string;
  label: string;
  value: string;
  note: string | null;
};

export async function listMarkers(db: DB, actor: Session, clientId: string) {
  assertCoach(actor);
  assertCanReadClient(actor, clientId);
  return all<Marker>(db, `SELECT id, kind, taken_on, label, value, note FROM health_markers WHERE client_id = ? ORDER BY taken_on DESC`, clientId);
}

export async function saveMarker(db: DB, actor: Session, input: { clientId: string; kind: string; takenOn: string; label: string; value: string; note: string }) {
  assertCoach(actor);
  assertCanMutate(actor);
  assertCanReadClient(actor, input.clientId);
  if (input.kind !== "blood_pressure" && input.kind !== "bloodwork") throw new ValidationError("Choose blood pressure or a bloodwork line.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.takenOn)) throw new ValidationError("Use a date.");
  const label = input.label.trim();
  const value = input.value.trim();
  if (!label || !value) throw new ValidationError("A marker needs a label and a value.");
  await run(
    db,
    `INSERT INTO health_markers (id, client_id, kind, taken_on, label, value, note) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    nid("mark"),
    input.clientId,
    input.kind,
    input.takenOn,
    label,
    value,
    input.note.trim() || null,
  );
}

export async function listFeedbackClips(db: DB, actor: Session, checkinId: string) {
  assertCoach(actor);
  const row = await get<{ client_id: string }>(db, `SELECT client_id FROM checkins WHERE id = ?`, checkinId);
  if (!row) return [];
  assertCanReadClient(actor, row.client_id);
  return all<{ id: string; mime: string; bytes: number }>(
    db,
    `SELECT id, mime, bytes FROM media_objects WHERE checkin_id = ? AND purpose = 'feedback' ORDER BY created_at`,
    checkinId,
  );
}

const CLIP_TYPES = ["video/mp4", "video/webm", "video/quicktime", "audio/mpeg", "audio/mp4", "audio/webm", "audio/wav", "audio/x-m4a"];

export async function saveFeedbackClip(db: DB, actor: Session, checkinId: string, mime: string, bytes: number) {
  assertCoach(actor);
  assertCanMutate(actor);
  const row = await get<{ client_id: string }>(db, `SELECT client_id FROM checkins WHERE id = ?`, checkinId);
  if (!row) throw new ValidationError("No such check-in.");
  if (!CLIP_TYPES.includes(mime)) throw new ValidationError("Attach an audio or video clip.");
  if (bytes <= 0 || bytes > 50 * 1024 * 1024) throw new ValidationError("Clips stay under 50 MB.");
  const id = nid("med");
  const key = `${row.client_id}/${id}`;
  await run(
    db,
    `INSERT INTO media_objects (id, client_id, checkin_id, kind, pose, purpose, storage_key, mime, bytes, created_at) VALUES (?, ?, ?, 'video', NULL, 'feedback', ?, ?, ?, ?)`,
    id,
    row.client_id,
    checkinId,
    key,
    mime,
    bytes,
    new Date().toISOString(),
  );
  return { id, key };
}
