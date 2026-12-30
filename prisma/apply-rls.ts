import { readFile } from "node:fs/promises";
import pg from "pg";

const url = process.env.DATABASE_MIGRATE_URL ?? process.env.DATABASE_URL;
if (!url) {
  throw new Error("DATABASE_MIGRATE_URL is required");
}

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  const sql = await readFile(new URL("./rls.sql", import.meta.url), "utf8");
  await client.query(sql);
  console.log("RLS applied");
} finally {
  await client.end();
}
