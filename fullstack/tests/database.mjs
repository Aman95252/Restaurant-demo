import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import fs from "node:fs";
const db = new PGlite({ extensions: { btree_gist } });
await db.exec(
  "create role anon;create role authenticated;create role service_role bypassrls;create schema extensions;set search_path=public,extensions;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$ select current_setting('app.uid',true)::uuid $$;grant usage on schema auth to authenticated;",
);
let dir = "../supabase/migrations/";
for (let f of fs.readdirSync(dir).sort()) {
  await db.exec(fs.readFileSync(dir + f, "utf8"));
  console.log(f);
}
console.log((await db.query("select count(*) from menu_items")).rows);
await db.exec(fs.readFileSync("tests/database.sql", "utf8"));
console.log("SQL assertions passed");
