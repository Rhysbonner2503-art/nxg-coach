import { get, openLocalFile, openMemory, openPostgres, type DB } from "./sql.js";
import { ensureDemoAssets, seed } from "./seed.js";

const cache = globalThis as unknown as { coachDb?: Promise<DB> };

function published(): boolean {
  return (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
}

function building(): boolean {
  return process.env.npm_lifecycle_event === "build" || process.env.NEXT_PHASE === "phase-production-build";
}

async function openAndSeed(): Promise<DB> {
  const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
  if (published() && !building() && databaseUrl === "") {
    throw new Error("DATABASE_URL is not set: declare the database in cursor-app.json and publish again");
  }
  const db = databaseUrl !== ""
    ? await openPostgres(databaseUrl)
    : building() || process.env.NODE_ENV === "production"
      ? await openMemory()
      : await openLocalFile();
  const existing = await get<{ n: number }>(db, "SELECT COUNT(*) AS n FROM users");
  if (!Number(existing?.n)) await seed(db);
  await ensureDemoAssets(db);
  return db;
}

export function getDatabase(): Promise<DB> {
  cache.coachDb ??= openAndSeed().catch((error: unknown) => {
    cache.coachDb = undefined;
    throw error;
  });
  return cache.coachDb;
}

export function dataBackend(): "postgres" | "local" {
  return process.env.DATABASE_URL?.trim() ? "postgres" : "local";
}
