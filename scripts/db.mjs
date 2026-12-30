import "./init.mjs";
import EmbeddedPostgres from "embedded-postgres";
import { existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
process.loadEnvFile();
const e = process.env;
if (
  e.PGDATABASE !== "luma_demo" ||
  e.PGHOST !== "127.0.0.1" ||
  e.LUMA_DEMO !== "yes"
)
  throw Error("Dedicated local demo required");
mkdirSync(".local", { recursive: true });
const databaseDir = resolve(".local/pg");
const db = new EmbeddedPostgres({
  databaseDir,
  port: +e.PGPORT,
  user: e.PGUSER,
  password: e.PGPASSWORD,
  persistent: true,
  authMethod: "scram-sha-256",
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  postgresFlags: ["-c", "listen_addresses=127.0.0.1"],
});
if (!existsSync(databaseDir + "/PG_VERSION")) await db.initialise();
await db.start();
try {
  await db.createDatabase(e.PGDATABASE);
} catch (e) {
  if (e.code !== "42P04") throw e;
}
console.log("Luma database ready");
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, async () => {
    await db.stop();
    process.exit();
  });
