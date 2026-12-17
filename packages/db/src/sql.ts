import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export type DB = {
  query<T extends Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  exec(sql: string): Promise<void>;
};

export function repoRoot(): string {
  const starts = [process.cwd()];
  try {
    starts.push(path.dirname(fileURLToPath(import.meta.url)));
  } catch {
    // The published bundle may not have a file URL. The app root is the working directory.
  }
  for (const start of starts) {
    let dir = start;
    for (let i = 0; i < 6; i += 1) {
      if (existsSync(path.join(dir, "cursor-app.json")) && existsSync(path.join(dir, "migrations"))) return dir;
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  return process.cwd();
}

const migrationsDir = path.join(repoRoot(), "migrations");

type QueryResult = { rows: Record<string, unknown>[] };
type PgClient = {
  connect(): Promise<void>;
  query(sql: string, params?: unknown[]): Promise<QueryResult>;
  end(): Promise<void>;
};
type PgModule = {
  Client: new (config: { connectionString: string }) => PgClient;
  types: { setTypeParser(oid: number, parser: (value: string) => unknown): void };
};
type Lite = {
  query(sql: string, params?: unknown[]): Promise<QueryResult>;
  exec(sql: string): Promise<unknown>;
};

let pgModule: PgModule | undefined;

async function loadPg(): Promise<PgModule> {
  if (!pgModule) {
    const loaded = (await import(/* webpackIgnore: true */ "pg")).default as unknown as PgModule;
    loaded.types.setTypeParser(20, (value) => Number(value));
    pgModule = loaded;
  }
  return pgModule;
}

async function loadPGlite(): Promise<new (dataDir?: string) => Lite> {
  const loaded = await import(/* webpackIgnore: true */ "@electric-sql/pglite");
  return (loaded as { PGlite: new (dataDir?: string) => Lite }).PGlite;
}

export function nid(prefix: string): string {
  return `${prefix}_${randomBytes(6).toString("hex")}`;
}

const SCRYPT = { N: 2048, r: 8, p: 1 } as const;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 32, SCRYPT).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  if (stored.startsWith("scrypt$")) {
    const [, salt, hash] = stored.split("$");
    if (!salt || !hash) return false;
    const got = scryptSync(password, salt, 32, SCRYPT);
    const expected = Buffer.from(hash, "hex");
    if (got.length !== expected.length) return false;
    return timingSafeEqual(got, expected);
  }
  const legacy = createHash("sha256").update(`coach-app-demo:${password}`).digest();
  let have: Buffer;
  try {
    have = Buffer.from(stored, "hex");
  } catch {
    return false;
  }
  if (have.length !== legacy.length) return false;
  return timingSafeEqual(have, legacy);
}

/** Local demo password comes from the environment. Otherwise the seed uses a random one. */
export function seedPasswordHash(): string {
  if (process.env.COACH_DEMO_LOGIN === "1") {
    const value = process.env.COACH_DEMO_PASSWORD?.trim() ?? "";
    if (value.length < 4) {
      throw new Error("Set COACH_DEMO_PASSWORD when COACH_DEMO_LOGIN=1");
    }
    return hashPassword(value);
  }
  return hashPassword(randomBytes(24).toString("hex"));
}

function plain<T extends Record<string, unknown>>(row: T): T {
  return { ...row };
}

function bind(sql: string, params: unknown[]): { text: string; values: unknown[] } {
  let index = 0;
  const text = sql.replace(/\?/g, () => {
    index += 1;
    return `$${index}`;
  });
  return { text, values: params };
}

export function splitSql(sql: string): string[] {
  return sql
    .split(";")
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);
}

export async function all<T extends Record<string, unknown>>(db: DB, sql: string, ...params: Array<string | number | null>): Promise<T[]> {
  const rows = await db.query<T>(sql, params);
  return rows.map(plain);
}

export async function get<T extends Record<string, unknown>>(db: DB, sql: string, ...params: Array<string | number | null>): Promise<T | undefined> {
  const rows = await all<T>(db, sql, ...params);
  return rows[0];
}

export async function run(db: DB, sql: string, ...params: Array<string | number | null>): Promise<void> {
  await db.query(sql, params);
}

export function attachPg(client: { query(sql: string, params?: unknown[]): Promise<QueryResult> }): DB {
  return {
    query: (async (sql, params = []) => {
      const bound = bind(sql, params);
      const result = await client.query(bound.text, bound.values);
      return result.rows as Record<string, unknown>[];
    }) as DB["query"],
    async exec(sql) {
      for (const statement of splitSql(sql)) await client.query(statement);
    },
  };
}

export function attachPglite(client: Lite): DB {
  return {
    query: (async (sql, params = []) => {
      const bound = bind(sql, params);
      const result = await client.query(bound.text, bound.values);
      return result.rows;
    }) as DB["query"],
    async exec(sql) {
      await client.exec(sql);
    },
  };
}

export async function applyMigrations(db: DB): Promise<void> {
  await db.exec("CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
  const done = new Set((await all<{ name: string }>(db, "SELECT name FROM schema_migrations")).map((row) => row.name));
  const files = (await readdir(migrationsDir)).filter((file) => file.endsWith(".sql")).sort();
  for (const file of files) {
    if (done.has(file)) continue;
    const sql = await readFile(path.join(migrationsDir, file), "utf8");
    await db.exec(sql);
    await run(db, "INSERT INTO schema_migrations (name) VALUES (?)", file);
  }
}

export async function openMemory(): Promise<DB> {
  const PGlite = await loadPGlite();
  const db = attachPglite(new PGlite());
  await applyMigrations(db);
  return db;
}

export async function openPostgres(connectionString: string): Promise<DB> {
  const pg = await loadPg();
  const client = new pg.Client({ connectionString });
  await client.connect();
  const db = attachPg(client);
  await applyMigrations(db);
  return db;
}

export async function openLocalFile(): Promise<DB> {
  const PGlite = await loadPGlite();
  const db = attachPglite(new PGlite(path.resolve(process.cwd(), ".pglite")));
  await applyMigrations(db);
  return db;
}
