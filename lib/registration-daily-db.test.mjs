import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const migration = readFileSync(new URL("../supabase/migrations/20261226115653_registration_daily_counts.sql", import.meta.url), "utf8");
const berlin = "(statement_timestamp() at time zone 'Europe/Berlin')::date";
const count = (step, day = berlin) => pg.query(`select public.increment_registration_daily(${day}, $1)`, [step]);
let pg;

before(async () => {
  pg = new PGlite();
  await pg.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    set time zone 'Pacific/Honolulu';
  `);
  await pg.exec(migration);
});
after(async () => { await pg.close(); });

test("the table stores only daily totals and the two public roles cannot read or increment them", async () => {
  const { rows } = await pg.query("select relrowsecurity from pg_class where oid='public.registration_daily_counts'::regclass");
  assert.equal(rows[0].relrowsecurity, true);
  const columns = await pg.query("select * from public.registration_daily_counts limit 0");
  assert.deepEqual(columns.fields.map(field => field.name), ["day", "started", "input", "requested", "verified", "completed"]);
  for (const role of ["anon", "authenticated"]) {
    await pg.exec(`set role ${role}`);
    try {
      await assert.rejects(pg.exec("select * from public.registration_daily_counts"), { code: "42501" });
      await assert.rejects(count("started"), { code: "42501" });
    } finally { await pg.exec("reset role"); }
  }
});

test("the backend can increment only one step at a time and read the two days separately", async () => {
  await pg.exec("begin; set local role service_role");
  try {
    for (const step of ["started", "input", "requested", "verified", "completed", "started"]) await count(step);
    await count("verified", berlin + " - 1");
    const { rows } = await pg.query("select started, input, requested, verified, completed from public.registration_daily_counts order by day desc");
    assert.deepEqual(rows, [
      { started: 2, input: 1, requested: 1, verified: 1, completed: 1 },
      { started: 0, input: 0, requested: 0, verified: 1, completed: 0 },
    ]);
  } finally { await pg.exec("rollback"); }
});

test("the next observation drops only aggregates older than the seven Berlin dates", async () => {
  await pg.exec("begin");
  try {
    await pg.exec(`insert into public.registration_daily_counts(day) values (${berlin} - 7), (${berlin} - 6)`);
    await pg.exec("set local role service_role");
    await count("input", berlin + " - 1");
    const {rows} = await pg.query(`select ${berlin} - day as age from public.registration_daily_counts order by day`);
    assert.deepEqual(rows, [{age: 6}, {age: 1}]);
  } finally { await pg.exec("rollback"); }
});

test("write grants, arbitrary inputs and days outside the reporting window stay blocked", async () => {
  await pg.exec("set role service_role");
  try {
    for (const sql of [
      "insert into public.registration_daily_counts(day) values (current_date)",
      "update public.registration_daily_counts set started = 100",
      "delete from public.registration_daily_counts",
      "truncate public.registration_daily_counts",
    ]) await assert.rejects(pg.exec(sql), { code: "42501" });
    for (const step of [null, "", "STARTED", "unknown"]) await assert.rejects(count(step), { code: "22023" });
    for (const day of ["null", berlin + " + 1", berlin + " - 2"]) await assert.rejects(count("started", day), { code: "22023" });
    assert.equal((await pg.query("select * from public.registration_daily_counts")).rows.length, 0);
  } finally { await pg.exec("reset role"); }
});
