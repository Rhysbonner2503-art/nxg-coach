import { createRequire } from "node:module";
import { attachPg, applyMigrations, get } from "../packages/db/dist/sql.js";
import { ensureDemoAssets, seed } from "../packages/db/dist/seed.js";

const require = createRequire(new URL("../packages/db/package.json", import.meta.url));
const pg = require("pg");

const url = process.env.DATABASE_URL?.trim() ?? "";
if (url === "") {
  console.log("migrate: nothing to do");
  process.exit(0);
}

pg.types.setTypeParser(20, (value) => Number(value));
const client = new pg.Client({ connectionString: process.env.DATABASE_URL_UNPOOLED?.trim() || url });
await client.connect();
try {
  await client.query("set lock_timeout = '60s'");
  await client.query("select pg_advisory_lock(7272741)");
  const db = attachPg(client);
  await applyMigrations(db);
  const existing = await get(db, "SELECT COUNT(*) AS n FROM users");
  if (!Number(existing?.n)) await seed(db);
  await ensureDemoAssets(db);
  console.log("migrate: ready");
} finally {
  await client.end();
}
