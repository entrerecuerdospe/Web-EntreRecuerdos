// Never accepts a database URL. This engine always starts in memory.
import { createRequire } from "node:module"
import { readFileSync, readdirSync } from "node:fs"
const { PGlite } = createRequire(import.meta.url)(process.env.PGLITE_MODULE || "@electric-sql/pglite")
const db = new PGlite()
const migrations = new URL("../migrations/", import.meta.url)
const tests = new URL("./", import.meta.url)
try {
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key,email text,invited_at timestamptz,email_confirmed_at timestamptz);
    create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    grant usage on schema storage to service_role;
    grant select on storage.buckets to service_role;
  `)
  for (const folder of [migrations, tests]) {
    for (const name of readdirSync(folder).filter(n=>n.endsWith(".sql")).sort()) {
      const sql=readFileSync(new URL(name,folder),"utf8")
      try {
        await db.exec(sql)
        console.log("OK",name)
      } catch(e) {
        console.error(name,e.message,e.where,e.detail,e.position && sql.slice(e.position-80,Number(e.position)+80))
        throw new Error("Falló el ensayo SQL")
      }
    }
  }
  const {exercise}=await import("./api.mjs")
  await exercise(db)
} finally { await db.close() }
