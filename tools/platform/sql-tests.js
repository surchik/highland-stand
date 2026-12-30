#!/usr/bin/env node
// The SQL suite (docs/specs/platform.final.md 10.2, with docs/specs/RULINGS.md S1 to S5, S8, S9 and S10).
//
//   node tools/platform/sql-tests.js [--only=group,group] [--keep] [--verbose]
//
// It starts a throwaway PostgreSQL 16 (pgtemp.js). First the migrations themselves (the group "migrations", a
// database of their own): the static checks of every SQL file (sqlcheck.js: every UPDATE and DELETE has a WHERE,
// nothing outside highland, no CASCADE, search_path pinned), the lockdown after each one against Supabase's
// default privileges, each migration's down and up again giving the same schema, nothing outside highland changed
// by any of them (the neighbours' schemas, the default privileges, the roles' settings), a full rollback leaving
// nothing, a changed or failing migration refused whole. Then a fresh database with Supabase's stand-ins
// (standins.sql) where the migrations are applied, rolled back to 0 and applied again (migrate.js), the test
// clock (test-clock.sql) is loaded, and every rule of the spec is held to account, as the callers a rule concerns:
// a visitor (anon), a player (authenticated), an outsider (an account of another app's email sign-up, no
// profile), an admin and service_role. A caller's call is made the way PostgREST makes it: on a connection logged
// in as "authenticator", in a transaction of its own, after "set local role anon|authenticated|service_role" and
// the JWT claims set for the transaction; a function marked stable runs in a read-only transaction. So the grants,
// policies and row level security are the database's own, really enforced; where pg-safeupdate's test stand-in is
// built (safeupdate/build.sh) the API's sessions load it too. A second database is then made with the optional
// handoff (deploy/supabase/optional/handoff.up.sql) loaded as well, for its cases and to show the rules still hold
// beside it.
//
// Prints one line per group and a FAIL line per broken rule, then "RESULT sql-tests: N assertions, F failed".
// Exit 0 only when nothing failed. Needs the npm package pg (npm install --prefix tools/platform).
"use strict";
const crypto = require("crypto");
const pgtemp = require("./pgtemp");
const ref = require("./ref");

const ARGS = process.argv.slice(2);
const ONLY = (ARGS.find(a => a.startsWith("--only=")) || "").slice(7).split(",").filter(Boolean);
const VERBOSE = ARGS.includes("--verbose");

let total = 0, failed = 0, groupName = "", groupCount = 0, groupFail = 0;
function ok(cond, what) {
  total++; groupCount++;
  if (cond !== true) { failed++; groupFail++; console.log("FAIL [" + groupName + "] " + what); }
  else if (VERBOSE) console.log("  ok " + what);
}
function eq(a, b, what) {
  const sa = JSON.stringify(a), sb = JSON.stringify(b);
  ok(sa === sb, what + (sa === sb ? "" : " (got " + sa + ", wanted " + sb + ")"));
}

// ------------------------------------------------------------------ callers
const U = {
  A: "00000000-0000-4000-8000-00000000000a", B: "00000000-0000-4000-8000-00000000000b",
  C: "00000000-0000-4000-8000-00000000000c", D: "00000000-0000-4000-8000-00000000000d",
  N: "00000000-0000-4000-8000-0000000000e0",   // signed in, no name yet
  R: "00000000-0000-4000-8000-0000000000f0",   // rate limits
  Q: "00000000-0000-4000-8000-0000000000f2",   // the limit on results
  S: "00000000-0000-4000-8000-0000000000f1",   // the score table
  AD: "00000000-0000-4000-8000-0000000000ad",
};

let admin, api, api2, clock = "", DBH = null, DBN = "";
async function setClock(interval) { clock = interval || ""; }
// a superuser's statement, with the test clock set for its transaction
async function su(sql, params) {
  await admin.query("begin");
  try {
    await admin.query("select set_config('hs_test.clock', $1, true)", [clock]);
    const r = await admin.query(sql, params);
    await admin.query("commit");
    return r.rows;
  } catch (e) { await admin.query("rollback"); throw e; }
}
// one call by one caller, as PostgREST would make it
async function as(who, sql, params, o = {}) {
  const c = o.conn || api;
  await c.query(o.readOnly ? "begin isolation level read committed read only" : "begin");
  try {
    // a player's token as GoTrue makes it for a sign-in with a provider (amr: oauth); "<id>:password" is the same
    // account signed in by email and password (the game's own email sign-in since migration 009); "<id>:otp" by a
    // one-time code or magic link, which the game never offers
    const role = who === "service_role" ? "service_role" : who ? "authenticated" : "anon";
    const [sub, how] = String(who || "").split(":");
    const claims = who === "service_role" ? { role } : who ? { sub, role, aud: "authenticated", amr: [{ method: how || "oauth", timestamp: 1700000000 }] } : { role };
    await c.query("select set_config('request.jwt.claims', $1, true), set_config('hs_test.clock', $2, true)", [JSON.stringify(claims), clock]);
    await c.query("set local role " + role);
    const r = await c.query(sql, params);
    if (o.hold) return { rows: r.rows, commit: () => c.query("commit"), rollback: () => c.query("rollback") };
    await c.query("commit");
    return r.rows;
  } catch (e) { await c.query("rollback").catch(() => {}); throw e; }
}
const STABLE = new Set(["hs_config", "hs_board", "hs_daily_status", "hs_profile_get", "hs_save_get", "hs_stats"]);
// a function by name with named arguments, as POST /rest/v1/rpc/<fn> does it; the answer's JSON
// (a jsonb argument is sent as JSON whatever its value, as PostgREST sends it; a text[] as a list)
const SIG = new Map();
async function argTypes(fn) {
  if (!SIG.has(fn)) {
    const rows = (await admin.query(`select p.proargnames as n, array(select format_type(t, null) from unnest(p.proargtypes) t) as t
      from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'highland' and p.proname = $1`, [fn])).rows;
    const m = {};
    for (const r of rows) (r.n || []).forEach((n, i) => { m[n] = r.t[i]; });
    SIG.set(fn, m);
  }
  return SIG.get(fn);
}
async function rpc(who, fn, args, o = {}) {
  const keys = Object.keys(args || {});
  const types = await argTypes(fn);
  const vals = keys.map(k => { const v = args[k]; return types[k] === "jsonb" ? JSON.stringify(v) : v; });
  const sql = "select highland." + fn + "(" + keys.map((k, i) => k + " => $" + (i + 1)).join(", ") + ") as r";
  const rows = await as(who, sql, vals, { readOnly: STABLE.has(fn), ...o });
  return o.hold ? rows : rows[0].r;
}
// the error a call raises: { msg, code, detail } or null
async function err(p) {
  try { await p; return null; } catch (e) { return { msg: e.message, code: e.code, detail: e.detail }; }
}
async function errMsg(p) { const e = await err(p); return e ? e.msg : ""; }

// ------------------------------------------------------------------ rulesets
const SCRIPT10 = [1, 2, 3, 5, 8, 10, 12, 15, 18, 20];
const SCRIPT12 = [1, 2, 3, 5, 8, 9, 10, 12, 14, 16, 18, 20];
function rules(o = {}) {
  const r = {
    v: 1,
    score: { win: 4000, lives: 3000, speed: 1500, thrift: 1500, lostMax: 3999 },
    levels: {
      erebuni: { waves: 10, rev: 1, script: SCRIPT10, d: [
        { lives: 30, min: 200, fast: 300, slow: 900, earnMax: 6000 }, { lives: 20, min: 200, fast: 300, slow: 900, earnMax: 5500 },
        { lives: 14, min: 200, fast: 300, slow: 900, earnMax: 5200 }] },
      tushpa: { waves: 12, rev: o.tushpaRev || 1, script: SCRIPT12, d: [
        { lives: 30, fast: 400, slow: 1100, earnMax: 7000 }, { lives: 20, fast: 400, slow: 1100, earnMax: 6500 },
        { lives: 14, fast: 400, slow: 1100, earnMax: 6200 }] },
    },
    daily: {
      pool: ["erebuni", "tushpa"], twists: ["thin", "few"], k: 5, j: 3, diff: 1, attempts: 3, waves: 12,
      skip: { tushpa: ["few"] },
      t: { thin: { earn: 0.8 }, few: { livesSet: 12 } },
      levels: {
        erebuni: { script: SCRIPT12, min: 150, fast: 200, slow: 700, earnMax: 4000 },
        tushpa: { script: SCRIPT12, min: 160, fast: 250, slow: 800, earnMax: 4500 },
      },
    },
  };
  return r;
}
const R2 = rules(), R3 = rules({ tushpaRev: 2 });

function dayNumber(dateStr) { return Math.floor(Date.parse(dateStr + "T00:00:00Z") / 86400000); }
function dayString(n) { return new Date(n * 86400000).toISOString().slice(0, 10); }
async function serverDay() { return (await su("select (highland._now() at time zone 'utc')::date::text as d"))[0].d; }
async function backRuns(user, interval) {
  await su("update highland.hs_runs set started_at = started_at - $2::interval where user_id = $1", [user, interval]);
}
async function runBegin(who, mode, level, diff, ruleset, twist) {
  const a = { p_mode: mode, p_level: level, p_diff: diff, p_ruleset: ruleset };
  if (twist !== undefined) a.p_twist = twist;
  return rpc(who, "hs_run_begin", a);
}
// begin a run, move its start back, post the stats; the answer (or the error's message)
async function play(who, ruleset, level, diff, stats, o = {}) {
  const b = await runBegin(who, o.mode || "campaign", level, diff, ruleset, o.twist);
  if (!b.ok) return { begin: b };
  await su("update highland.hs_runs set started_at = started_at - $2::interval where id = $1", [b.run_id, o.back || "40 minutes"]);
  const e = await err(rpc(who, "hs_score_submit", { p_run: b.run_id, p_stats: stats }));
  if (e) return { error: e.msg, detail: e.detail, run: b.run_id };
  return { ...(await su("select score, stars, flags, board from highland.hs_scores where run_id = $1", [b.run_id]))[0], run: b.run_id };
}

// ------------------------------------------------------------------ the groups
const GROUPS = [];
function group(name, fn) { GROUPS.push({ name, fn }); }

const TABLES = ["hs_profiles", "hs_saves", "hs_rulesets", "hs_runs", "hs_scores", "hs_score_best", "hs_sessions", "hs_events",
  "hs_admins", "hs_config", "hs_name_blocklist", "hs_rate", "hs_superadmins", "hs_super_audit"];
const OPEN_FNS = ["hs_config", "hs_track", "hs_board", "hs_daily_status"];
const PLAYER_FNS = ["hs_profile_get", "hs_profile_set_name", "hs_save_get", "hs_save_put", "hs_run_begin", "hs_score_submit", "hs_delete_account"];
const ADMIN_FNS = ["hs_stats", "hs_admin_publish_ruleset", "hs_admin_set_config", "hs_admin_moderate", "hs_admin_remove_score", "hs_admin_purge_events"];
// the superadmin's Players view (P10, migration 006): granted to authenticated, each asks for a superadmin itself
const SUPER_FNS = ["hs_super_players", "hs_super_player"];
// the owner's two commands, run as postgres through the SSH tunnel: granted to nobody
const OWNER_FNS = ["hs_grant_superadmin_by_email", "hs_revoke_superadmin_by_email"];
// a call of each function that would be valid in shape, to see who may make it
const SAMPLE = {
  hs_profile_get: {}, hs_profile_set_name: { p_name: "Tryname" }, hs_save_get: {}, hs_save_put: { p_expected: 0, p_data: { v: 1 } },
  hs_run_begin: { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_ruleset: "2" },
  hs_score_submit: { p_run: "00000000-0000-4000-8000-000000000999", p_stats: { won: true } }, hs_delete_account: {},
  hs_stats: { p_days: 7 }, hs_admin_publish_ruleset: { p_id: "x", p_data: {} }, hs_admin_set_config: { p_key: "gate", p_value: "off" },
  hs_admin_moderate: { p_user: U.B, p_hidden: true }, hs_admin_remove_score: { p_score: 1 }, hs_admin_purge_events: { p_days: 180 },
  hs_super_players: {}, hs_super_player: { p_user: U.B }, hs_grant_superadmin_by_email: { p_email: "a@example.com" }, hs_revoke_superadmin_by_email: { p_email: "a@example.com" },
};

group("structure", async (ctx) => {
  const tables = TABLES.concat(ctx.handoff ? ["hs_handoff"] : []);
  const rows = await su(`select c.relname, c.relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'highland' and c.relkind in ('r', 'p') order by 1`);
  eq(rows.map(r => r.relname).sort(), tables.concat(["schema_migrations"]).sort(), "the tables of highland are the spec's " + tables.length + " and the bookkeeping");
  ok(rows.every(r => r.relrowsecurity), "row level security is on for every table of highland");
  eq(await su(`select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'highland' and c.relkind in ('r', 'p') and not exists (select 1 from pg_policy p where p.polrelid = c.oid) order by 1`), [],
    "and every one of them has at least one policy");
  eq((await su(`select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'highland' and c.relkind = 'v'
    and not coalesce(c.reloptions @> array['security_invoker=true'], false)`)), [], "every view reads with its caller's rights (security_invoker)");
  // nothing of the schema for any API role: tables, views, sequences, the schema's functions
  const privs = await su(`select c.relname, r.role, q.priv from pg_class c join pg_namespace n on n.oid = c.relnamespace,
      (values ('anon'), ('authenticated'), ('service_role'), ('public')) r(role),
      (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) q(priv)
    where n.nspname = 'highland' and c.relkind in ('r', 'p', 'v', 'm')
      and has_table_privilege(case when r.role = 'public' then 'anon' else r.role end, c.oid, q.priv)`);
  eq(privs, [], "no API role (anon, authenticated, service_role) holds any privilege on any table or view of highland");
  eq(await su(`select c.relname, a.attname, r.role from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace,
      (values ('anon'), ('authenticated'), ('service_role')) r(role)
    where n.nspname = 'highland' and a.attnum > 0 and not a.attisdropped and has_column_privilege(r.role, c.oid, a.attnum, 'SELECT')`), [],
    "nor on any column");
  const seq = await su(`select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace, (values ('anon'), ('authenticated'), ('service_role')) r(role)
    where n.nspname = 'highland' and c.relkind = 'S'
      and (has_sequence_privilege(r.role, c.oid, 'USAGE') or has_sequence_privilege(r.role, c.oid, 'SELECT') or has_sequence_privilege(r.role, c.oid, 'UPDATE'))`);
  eq(seq, [], "nor on any sequence");
  eq((await su(`select has_schema_privilege('anon', 'highland', 'usage') a, has_schema_privilege('authenticated', 'highland', 'usage') u,
    has_schema_privilege('service_role', 'highland', 'usage') s, has_schema_privilege('anon', 'highland', 'create') or has_schema_privilege('authenticated', 'highland', 'create')
    or has_schema_privilege('service_role', 'highland', 'create') c`))[0], { a: true, u: true, s: false, c: false },
    "the schema: USAGE for anon and authenticated, nothing for service_role, CREATE for nobody");
  eq(await su(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'highland' and has_function_privilege('public', p.oid, 'execute')`), [],
    "no function of highland is executable by PUBLIC");
  eq(await su(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'highland' and (p.proconfig is null or not p.proconfig @> array['search_path=""'])`), [], "every function of highland pins its search_path (security definer or not)");
  eq(await su(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'highland' and p.proname like 'hs\\_%' and not p.prosecdef`), [], "every hs_ function is security definer");
  eq(await su(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace, (values ('anon'), ('authenticated'), ('service_role')) r(role)
    where n.nspname = 'highland' and p.proname not like 'hs\\_%' and has_function_privilege(r.role, p.oid, 'execute')`), [],
    "no helper (_...) is executable by anon, authenticated or service_role");
  ok((await su(`select count(*)::int n from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'highland' and p.proname like '\\_%'`))[0].n >= 25,
    "and the helpers are there, all named _...");
  eq(await su(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'highland' and p.proname not like 'hs\\_%' and p.proname not like '\\_%'`), [], "every function of highland is named hs_ (a door) or _ (a helper)");
  const exec = await su(`select p.proname, has_function_privilege('anon', p.oid, 'execute') as a, has_function_privilege('authenticated', p.oid, 'execute') as u,
      has_function_privilege('service_role', p.oid, 'execute') as s
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'highland' and p.proname like 'hs\\_%' order by 1`);
  const open = OPEN_FNS.concat(ctx.handoff ? ["hs_handoff_put", "hs_handoff_take"] : []);
  eq(exec.filter(r => r.a).map(r => r.proname).sort(), open.slice().sort(), "a visitor may run exactly the open functions");
  eq(exec.filter(r => r.u).map(r => r.proname).sort(), open.concat(PLAYER_FNS, ADMIN_FNS, SUPER_FNS).sort(), "a signed-in account may run exactly the open, the player's, the admin's and the superadmin's (which ask for a player, an admin or a superadmin themselves)");
  eq(exec.filter(r => r.s).map(r => r.proname), [], "service_role may run none");
  eq(exec.filter(r => OWNER_FNS.includes(r.proname)).filter(r => r.a || r.u || r.s).map(r => r.proname), [], "the owner's two commands (the superadmin's grant and revoke) are executable by no API role");
  eq(exec.map(r => r.proname).sort(), open.concat(PLAYER_FNS, ADMIN_FNS, SUPER_FNS, OWNER_FNS).sort(), "no other hs_ function exists in highland");
  eq((await su(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'highland' and p.proname like 'hs\\_%' and p.provolatile <> 'v' order by 1`)).map(r => r.proname), [...STABLE].sort(),
    "exactly six hs_ functions are stable (PostgREST runs those read-only), and no seventh");
  eq(await su(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_roles r on r.oid = p.proowner
    where n.nspname = 'highland' and (r.rolsuper or r.rolname <> 'postgres')`), [],
    "every function belongs to postgres, which is not a superuser");
  eq(await su(`select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace join pg_roles r on r.oid = c.relowner
    where n.nspname = 'highland' and r.rolname <> 'postgres'`), [], "and every table, view, index and sequence");
  // nothing of the game anywhere else: no hs_ object and no helper outside highland, no other schema of its own
  eq(await su(`select n.nspname || '.' || c.relname as x from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname <> 'highland' and (c.relname like 'hs\\_%' or c.relname like 'schema_migrations') union all
    select n.nspname || '.' || p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname <> 'highland' and p.proname like 'hs\\_%'`), [],
    "no hs_ object exists outside highland (nothing in public)");
  eq(await su(`select nspname from pg_namespace where nspname in ('hs_private') or nspname like 'hs\\_%'`), [], "and no second schema of the game's");
  const tmo = await su(`select p.proname, p.proconfig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'highland' and p.proname in ('hs_stats', 'hs_admin_purge_events', 'hs_delete_account', 'hs_super_players', 'hs_super_player') order by 1`);
  eq(tmo.map(r => r.proname + ":" + (r.proconfig.find(x => x.startsWith("statement_timeout")) || "")),
    ["hs_admin_purge_events:statement_timeout=60s", "hs_delete_account:statement_timeout=30s", "hs_stats:statement_timeout=30s",
      "hs_super_player:statement_timeout=30s", "hs_super_players:statement_timeout=30s"],
    "the five heavy functions carry their own statement timeout");
  eq(ctx.warnings, [], "the migrations' closing checks warn of nothing on this stand-in (applied, rolled back to 0 and applied again)");
});

group("refusals", async () => {
  // every table, every way, as a visitor, a player and service_role: refused by the database itself
  const sqlOf = {
    select: t => "select * from highland." + t + " limit 1",
    insert: t => "insert into highland." + t + " default values",
    delete: t => "delete from highland." + t + " where true",
  };
  for (const who of [null, U.A, "service_role"]) {
    const label = who === "service_role" ? "service_role" : who ? "a player" : "a visitor";
    for (const t of TABLES.concat(["schema_migrations"])) {
      for (const op of ["select", "insert", "delete"]) {
        const m = await errMsg(as(who, sqlOf[op](t)));
        ok((who === "service_role" ? /permission denied for (schema highland|table)/ : /permission denied for table/).test(m), label + " cannot " + op + " " + t + (m ? "" : " (it ran)"));
      }
      const m = await errMsg(as(who, "update highland." + t + " set " + firstColumn[t] + " = " + firstColumn[t] + " where true"));
      ok((who === "service_role" ? /permission denied for (schema highland|table)/ : /permission denied for table/).test(m), label + " cannot update " + t);
    }
    for (const v of ["_v_sessions", "_v_battles"]) ok(/permission denied for (view|table|schema highland)/.test(await errMsg(as(who, "select * from highland." + v))), label + " cannot read the view " + v);
    for (const h of ["highland._is_admin()", "highland._uid()", "highland._member()", "highland._now()", "highland._rate_ok('x', 'y', 60, 9)", "highland._name_clean('Abcdef')"]) {
      const m = await errMsg(as(who, "select " + h));
      ok(who === "service_role" ? /permission denied for (schema highland|function)/.test(m) : /permission denied for function/.test(m), label + " cannot call the helper " + h + " (" + m + ")");
    }
  }
  // a visitor may not run any function but the open ones
  for (const fn of PLAYER_FNS.concat(ADMIN_FNS, SUPER_FNS, OWNER_FNS)) {
    const m = await errMsg(rpc(null, fn, SAMPLE[fn]));
    ok(/permission denied for function/.test(m), "a visitor is refused " + fn + " (" + m + ")");
  }
  // service_role (the service key's role) may run none of them, not even the open ones
  for (const fn of OPEN_FNS.concat(PLAYER_FNS, ADMIN_FNS, SUPER_FNS, OWNER_FNS)) {
    const m = await errMsg(as("service_role", "select highland." + fn + "()"));
    ok(/permission denied for (schema highland|function)/.test(m), "service_role is refused " + fn + " (" + m + ")");
  }
  // a player is refused every admin function, by the function's own word
  for (const fn of ADMIN_FNS) {
    const e = await err(rpc(U.A, fn, SAMPLE[fn]));
    ok(e && e.msg === "not_admin" && e.code === "42501", "a player is refused " + fn + " with not_admin (" + (e && e.msg) + ")");
  }
  // an unknown name and an overload that does not exist
  ok(/does not exist/.test(await errMsg(as(null, "select highland.hs_secret()"))), "a function that does not exist");
  ok(/does not exist/.test(await errMsg(as(null, "select highland.hs_config(p_x => 1)"))), "an argument a function does not have");
  // auth.users, as on Supabase, is not the API's either
  ok(/permission denied/.test(await errMsg(as(U.A, "select * from auth.users"))), "a player cannot read auth.users");
});
const firstColumn = { schema_migrations: "name", hs_profiles: "name", hs_saves: "version", hs_rulesets: "active", hs_runs: "diff", hs_scores: "score",
  hs_score_best: "score", hs_sessions: "build", hs_events: "seq", hs_admins: "note", hs_config: "value", hs_name_blocklist: "kind", hs_rate: "n",
  hs_superadmins: "note", hs_super_audit: "what" };

group("names", async () => {
  ok((await rpc(U.A, "hs_profile_get", {})).name === null, "no profile yet: name is null");
  ok((await rpc(U.A, "hs_profile_get", {})).admin === false, "and not an admin");
  // the table of names the page's own check is held to as well (ref.js)
  for (const [n, want, what] of ref.NAME_CASES) {
    if (!/^name_/.test(want)) continue;
    eq(await errMsg(rpc(U.A, "hs_profile_set_name", { p_name: n })), want, "refused: " + what);
  }
  for (const [n, want, what] of ref.NAME_CASES) {
    if (/^name_/.test(want)) continue;
    eq((await su("select highland._name_clean($1) as n", [n]))[0].n, want, "accepted: " + what);
  }
  eq((await rpc(U.A, "hs_profile_set_name", { p_name: "  Արամ   Aram " })).name, "Արամ Aram", "Armenian letters accepted, spaces trimmed and made one");
  eq((await errMsg(as(U.A, "select count(*) from highland.hs_profiles"))).includes("permission denied"), true, "a player reads not even his own profile row");
  eq(await errMsg(rpc(U.B, "hs_profile_set_name", { p_name: "արամ_aram" })), "name_taken", "the same name folded (case, underscore) is taken");
  eq(await errMsg(rpc(U.B, "hs_profile_set_name", { p_name: "Արամ A.r.a.m" })), "name_taken", "dots folded away too");
  eq((await rpc(U.B, "hs_profile_set_name", { p_name: "Ar4m" })).ok, true, "Ar4m is not Արամ Aram");
  eq(await errMsg(rpc(U.C, "hs_profile_set_name", { p_name: "a r a m" })), "name_taken", "a r a m folds to Ar4m's aram");
  eq((await rpc(U.B, "hs_profile_set_name", { p_name: "Bagrat" })).name, "Bagrat", "a change in the first ten minutes is free");
  eq((await rpc(U.B, "hs_profile_get", {})).name, "Bagrat", "the player reads his own name through the function");
  eq((await rpc(U.B, "hs_profile_set_name", { p_name: "Bagrat" })).ok, true, "the same name again is no change");
  for (const [who, n] of [[U.C, "Нарек"], [U.D, "山田太郎"]]) eq((await rpc(who, "hs_profile_set_name", { p_name: n })).name, n, "letters of another alphabet: " + n);
  const L = await su(`select highland._name_letters('محمد') a, highland._name_letters('Zoë 7') b, highland._name_letters('Ελένη') c, highland._name_letters('a😀b') d`);
  ok(L[0].a && L[0].b && L[0].c && !L[0].d, "Arabic, accented Latin and Greek are letters; a picture is not");
  eq(await errMsg(rpc(U.S, "hs_profile_set_name", { p_name: "Supporters" })), "", "an exact reserved word inside a longer name is allowed");
  // the weekly limit: past the first ten minutes, one change in seven days
  await setClock("11 minutes");
  eq(await errMsg(rpc(U.B, "hs_profile_set_name", { p_name: "Bagrat II" })), "name_wait", "past the first ten minutes a second change waits a week");
  await setClock("8 days");
  eq((await rpc(U.B, "hs_profile_set_name", { p_name: "Bagrat II" })).name, "Bagrat II", "after seven days it is allowed");
  await setClock("8 days 1 hour");
  eq(await errMsg(rpc(U.B, "hs_profile_set_name", { p_name: "Bagrat III" })), "name_wait", "and then the week starts again");
  await setClock("");
  // twenty changes an hour
  let last = "";
  for (let i = 0; i < 21; i++) last = await errMsg(rpc(U.R, "hs_profile_set_name", { p_name: "Rater " + String.fromCharCode(97 + i) }));
  eq(last, "rate_limited", "the 21st name call in an hour is refused");
  const e = await err(rpc(U.R, "hs_profile_set_name", { p_name: "Rater zz" }));
  eq(e && e.code, "PT429", "with PostgREST's 429 code");
  // the admin renames and hides
  ok((await rpc(U.AD, "hs_profile_get", {})).admin === true, "the admin's profile says admin");
});

group("saves", async () => {
  eq((await rpc(U.A, "hs_save_get", {})).version, 0, "no save yet: version 0");
  ok((await rpc(U.A, "hs_save_get", {})).data === null, "and no data");
  eq((await rpc(U.A, "hs_save_put", { p_expected: 0, p_data: { v: 1, keys: { hs_records: "{}" } }, p_device: "iPad" })).version, 1, "first write");
  eq((await rpc(U.A, "hs_save_put", { p_expected: 1, p_data: { v: 1, keys: { hs_records: "{\"erebuni\":1}" } }, p_device: "iPad" })).version, 2, "second write");
  const stale = await rpc(U.A, "hs_save_put", { p_expected: 1, p_data: { v: 1, keys: {} }, p_device: "PC" });
  ok(stale.ok === false && stale.version === 2, "a stale write is turned away with the version stored");
  ok(/erebuni/.test(stale.data.keys.hs_records) && stale.device === "iPad", "and gets the stored save and its device back");
  eq((await rpc(U.A, "hs_save_put", { p_expected: 0, p_data: { v: 1 } })).ok, false, "a first write over an existing save is turned away");
  const g = await rpc(U.A, "hs_save_get", {});
  ok(g.version === 2 && g.device === "iPad" && typeof g.updated_at === "string" && typeof g.now === "string", "the save reads back with its version, device and time");
  eq(await errMsg(rpc(U.A, "hs_save_put", { p_expected: 2, p_data: { k: "x".repeat(270000) } })), "save_too_large", "a save over 256 KB");
  eq(await errMsg(as(U.A, "select highland.hs_save_put(2, '[1]')")), "save_invalid", "a save that is not an object");
  eq(await errMsg(as(U.A, "select highland.hs_save_put(2, null)")), "save_invalid", "a save that is null");
  eq((await rpc(U.A, "hs_save_get", { p_channel: "next" })).version, 0, "the staging channel has a save of its own");
  eq((await rpc(U.A, "hs_save_put", { p_expected: 0, p_data: { v: 1, keys: { hs_records: "{\"staging\":1}" } }, p_device: "next:test", p_channel: "next" })).version, 1, "and writes it");
  ok(/erebuni/.test((await rpc(U.A, "hs_save_get", {})).data.keys.hs_records), "the live save is untouched by it");
  eq(await errMsg(rpc(U.A, "hs_save_put", { p_expected: 0, p_data: {}, p_channel: "beta" })), "channel_unknown", "a channel that does not exist");
  eq(await errMsg(rpc(U.A, "hs_save_get", { p_channel: "beta" })), "channel_unknown", "nor can it be read");
  eq((await rpc(U.B, "hs_save_get", {})).version, 0, "B has no save and cannot see A's");
  // two devices race a first write: the second waits for the first, then gets the first's save back
  const t1 = await rpc(U.C, "hs_save_put", { p_expected: 0, p_data: { v: 1, keys: { from: "one" } }, p_device: "one" }, { hold: true });
  const p2 = rpc(U.C, "hs_save_put", { p_expected: 0, p_data: { v: 1, keys: { from: "two" } }, p_device: "two" }, { conn: api2 });
  await new Promise(r => setTimeout(r, 300));
  await t1.commit();
  const r2 = await p2;
  ok(r2.ok === false && r2.version === 1 && r2.data.keys.from === "one" && r2.device === "one", "two devices racing a first write: the second gets the first's save back");
  // 240 writes an hour
  let v = 0, last = null;
  for (let i = 0; i < 241; i++) {
    const e = await err(rpc(U.R, "hs_save_put", { p_expected: v, p_data: { v: 1, n: i } }).then(x => { v = x.version; }));
    last = e;
  }
  ok(last && last.msg === "rate_limited" && v === 240, "the 241st save write in an hour is refused (" + (last && last.msg) + ", " + v + " written)");
});

group("rulesets", async () => {
  eq(await errMsg(rpc(U.A, "hs_admin_publish_ruleset", { p_id: "2", p_data: R2 })), "not_admin", "a player publishes a ruleset");
  eq((await rpc(U.AD, "hs_admin_publish_ruleset", { p_id: "2", p_data: R2 })).ok, true, "the admin publishes ruleset 2");
  eq((await rpc(U.AD, "hs_admin_publish_ruleset", { p_id: "3", p_data: R3 })).ok, true, "and ruleset 3 (Tushpa's rev moved, Erebuni's did not)");
  eq((await rpc(U.AD, "hs_admin_publish_ruleset", { p_id: "3-next", p_data: R3 })).ok, true, "and the staging page's 3-next");
  const bad = (f) => { const r = JSON.parse(JSON.stringify(R2)); f(r); return r; };
  const cases = [
    [bad(r => { delete r.levels.erebuni.rev; }), "erebuni: rev", "a battlefield without its rev (RULINGS S4)"],
    [bad(r => { r.levels.erebuni.rev = "x"; }), null, "a rev that is not a number"],
    [bad(r => { r.levels.erebuni.script = [1, 2, 3]; }), "erebuni: script", "a script table of the wrong length"],
    [bad(r => { r.levels.erebuni.script = SCRIPT10.slice(0, 9).concat([19]); }), "erebuni: script", "a script table that does not end on 20"],
    [bad(r => { r.levels.erebuni.d.pop(); }), "erebuni", "two difficulties instead of three"],
    [bad(r => { r.levels.erebuni.d[1].fast = 950; }), "erebuni: difficulty 1", "fast not under slow"],
    [bad(r => { r.levels.erebuni.d[1].fast = "quick"; }), null, "a pace that is not a number"],
    [bad(r => { r.levels.erebuni.waves = 0; }), "erebuni", "no waves"],
    [bad(r => { delete r.daily.waves; }), "daily: waves", "a daily without its own length (RULINGS S5)"],
    [bad(r => { delete r.daily.levels.tushpa; }), "tushpa: the daily's table", "a daily without its table for a battlefield of its pool"],
    [bad(r => { r.daily.levels.erebuni.script = SCRIPT10; }), "erebuni: the daily's script", "a daily script that is not daily.waves long"],
    [bad(r => { r.daily.pool.push("nowhere"); }), "nowhere: not a battlefield", "a pool that names a battlefield the ruleset lacks"],
    [bad(r => { r.daily.skip.erebuni = ["thin", "few"]; }), "erebuni: no twist left", "a battlefield that leaves out every twist"],
    [bad(r => { r.daily.k = 4; }), "daily: k shares a factor with the pool", "a step k that shares a factor with the pool"],
    [bad(r => { r.daily.j = 2; }), "daily: j shares a factor with the twists", "a step j that shares a factor with the twists"],
    [bad(r => { r.daily.diff = 3; }), "daily: diff or attempts", "a daily difficulty that does not exist"],
    [bad(r => { delete r.score; }), "shape", "no score weights"],
    [bad(r => { delete r.daily; }), "daily", "no daily at all"],
    [bad(r => { r.daily.pool = "erebuni"; }), "daily", "a pool that is not a list"],
    [bad(r => { r.levels.erebuni.d[0].min = "abc"; }), "a value that is not a number", "a min that is not a number (it would fail every run's begin)"],
    [bad(r => { r.levels.erebuni.d[0].min = -1; }), "erebuni: difficulty 0", "a min under zero"],
    [bad(r => { r.score.win = "4000.5"; }), "a value that is not a number", "a weight that is not a whole number (hs_score_submit adds it as one)"],
    [bad(r => { r.score.speed = 1500.5; }), "a value that is not a number", "a weight that is a fraction"],
    [bad(r => { r.score.lostMax = "x"; }), "a value that is not a number", "a lostMax that is not a number"],
    [bad(r => { r.daily.t.thin.earn = "lots"; }), "a value that is not a number", "a twist multiplier that is not a number"],
    [bad(r => { r.daily.t.thin.fast = 0; }), "daily: twist thin", "a twist multiplier of zero"],
    [bad(r => { r.daily.t.few.livesSet = 0; }), "daily: twist few", "a twist that sets no defenders"],
    [bad(r => { r.daily.t.few.livesSet = "x"; }), "a value that is not a number", "a livesSet that is not a number"],
    [bad(r => { r.daily.t = [1]; }), "daily: t", "twists' table that is not an object"],
    [bad(r => { r.daily.levels.erebuni.min = "abc"; }), "a value that is not a number", "a daily min that is not a number"],
    [bad(r => { r.daily.t.thin.slow = 0.2; }), "erebuni: the daily's table under twist thin", "a twist that brings slow under fast"],
    ["[1]", "shape", "not an object"],
  ];
  for (const [data, detail, what] of cases) {
    const e = await err(rpc(U.AD, "hs_admin_publish_ruleset", { p_id: "9", p_data: data }));
    ok(e && e.msg === "ruleset_invalid" && (detail === null || e.detail === detail), "refused: " + what + " (" + (e ? e.msg + " / " + e.detail : "published") + ")");
  }
  eq(await errMsg(rpc(U.AD, "hs_admin_publish_ruleset", { p_id: "a b", p_data: R2 })), "ruleset_invalid", "an id with a space");
  // a kept rev must mean the same battle (the boards are keyed by it, RULINGS S4), on the same channel
  for (const [data, detail, what] of [
    [bad(r => { r.levels.erebuni.d[1].lives = 25; }), "erebuni: its rev is kept but the battle or the score changed (move its rev)", "Erebuni's defenders changed, its rev kept"],
    [bad(r => { r.levels.erebuni.d[2].fast = 310; }), "erebuni: its rev is kept but the battle or the score changed (move its rev)", "Erebuni's pace changed, its rev kept"],
    [bad(r => { r.levels.tushpa.script = SCRIPT12.slice(0, 11).concat([20]).map((x, i) => i === 0 ? 2 : x); }), "tushpa: its rev is kept but the battle or the score changed (move its rev)", "Tushpa's script changed, its rev kept"],
    [bad(r => { r.score.speed = 1600; r.levels.tushpa.rev = 7; }), "erebuni: its rev is kept but the battle or the score changed (move its rev)", "the score's weights changed, one rev kept"],
  ]) {
    const e = await err(rpc(U.AD, "hs_admin_publish_ruleset", { p_id: "9", p_data: data }));
    ok(e && e.msg === "ruleset_invalid" && e.detail === detail, "refused: " + what + " (" + (e ? e.msg + " / " + e.detail : "published") + ")");
  }
  eq(await errMsg(rpc(U.AD, "hs_admin_publish_ruleset", { p_id: "2", p_data: bad(r => { r.levels.erebuni.d[1].lives = 25; }) })), "ruleset_invalid", "nor by publishing ruleset 2 again with it");
  eq((await rpc(U.AD, "hs_admin_publish_ruleset", { p_id: "9", p_data: bad(r => { r.score.speed = 1600; r.levels.erebuni.rev = 8; r.levels.tushpa.rev = 7; r.score.lostMax = 3000; }) })).ok, true,
    "the weights changed with every rev moved: published");
  eq((await rpc(U.AD, "hs_admin_publish_ruleset", { p_id: "9", p_data: bad(r => { r.score.speed = 1600; r.levels.erebuni.rev = 8; r.levels.tushpa.rev = 7; }) })).ok, true,
    "lostMax alone may change (it is no campaign board's)");
  eq((await rpc(U.AD, "hs_admin_publish_ruleset", { p_id: "9-next", p_data: bad(r => { r.levels.erebuni.d[1].lives = 25; r.levels.erebuni.rev = 8; r.levels.tushpa.rev = 2; }) })).ok, true,
    "a staging ruleset is held only to the staging channel's (Erebuni's rev 8 means another battle on the live boards)");
  await su("delete from highland.hs_rulesets where id in ('9', '9-next')");
  ok((await su("select count(*)::int as n from highland.hs_rulesets where id = '9'"))[0].n === 0, "none of them was stored");
  // the switches
  eq(await errMsg(rpc(U.A, "hs_admin_set_config", { p_key: "gate", p_value: "off" })), "not_admin", "a player sets the gate");
  eq((await rpc(U.AD, "hs_admin_set_config", { p_key: "gate", p_value: "optional" })).gate, "optional", "the admin sets the gate");
  eq((await rpc(null, "hs_config", {})).gate, "optional", "and a visitor's hs_config says so");
  ok(!("ev_cap_hour" in (await rpc(null, "hs_config", {}))), "hs_config shows a visitor no private switch");
  for (const [k, v, what] of [["gate", "sometimes", "a gate value that does not exist"], ["ev_cap_hour", "many", "a cap that is not a number"],
      ["notice", "x".repeat(141), "a notice over 140 characters"]]) {
    eq(await errMsg(rpc(U.AD, "hs_admin_set_config", { p_key: k, p_value: v })), "value_invalid", "refused: " + what);
  }
  eq(await errMsg(rpc(U.AD, "hs_admin_set_config", { p_key: "secret", p_value: 1 })), "key_unknown", "a switch that does not exist");
  eq(await errMsg(as(U.AD, "select highland.hs_admin_set_config(null, '1'::jsonb)")), "key_unknown", "a switch with no name");
  eq(await errMsg(rpc(U.AD, "hs_admin_set_config", { p_key: "boards", p_value: { pad: "x".repeat(4100) } })), "value_invalid", "a switch over 4 KB (hs_config sends it to every visitor)");
  eq((await rpc(U.AD, "hs_admin_set_config", { p_key: "boards", p_value: { pad: "x".repeat(3000) } })).boards.pad.length, 3000, "one of 3 KB is kept");
  await as(U.AD, "select highland.hs_admin_set_config('boards', 'null'::jsonb)");
  await as(U.AD, "select highland.hs_admin_set_config('gate', 'null'::jsonb)");
  ok(!("gate" in (await rpc(null, "hs_config", {}))), "a null value removes the switch");
  eq((await rpc(U.AD, "hs_admin_set_config", { p_key: "notice", p_value: "Back at six." })).notice, "Back at six.", "a notice for the gate's cards");
  await as(U.AD, "select highland.hs_admin_set_config('notice', 'null'::jsonb)");
});

group("scores", async () => {
  for (const who of [U.C, U.D, U.S, U.N]) { /* names were set in "names" for A, B, C, D */ }
  await rpc(U.S, "hs_profile_set_name", { p_name: "Sargis" });
  eq(await errMsg(runBegin(U.N, "campaign", "erebuni", 1, "2")), "no_profile", "a player without a name begins no run");
  eq(await errMsg(runBegin(U.A, "arena", "erebuni", 1, "2")), "mode_unknown", "a mode that does not exist");
  eq(await errMsg(runBegin(U.A, "campaign", "erebuni", 1, "99")), "ruleset_unknown", "a run under an unpublished ruleset");
  eq(await errMsg(runBegin(U.A, "campaign", "nowhere", 1, "2")), "level_unknown", "a run on a battlefield the ruleset lacks");
  eq(await errMsg(runBegin(U.A, "campaign", "erebuni", 3, "2")), "diff_unknown", "a difficulty that does not exist");
  eq(await errMsg(runBegin(U.A, "campaign", "erebuni", -1, "2")), "diff_unknown", "a difficulty of -1 (jsonb would read it as Hard)");
  const b0 = await runBegin(U.A, "campaign", "erebuni", 1, "2");
  ok(b0.ok === true && /^[0-9a-f-]{36}$/.test(b0.run_id) && b0.attempts_left === null, "a campaign run begins with its token");
  const good = { won: true, lives: 20, waves: 10, sim_sec: 600, spent: 900, earned: 3000, loadout: "std", build: "2026-11-20" };
  const e0 = await err(rpc(U.A, "hs_score_submit", { p_run: b0.run_id, p_stats: good }));
  ok(e0 && e0.msg === "score_implausible" && e0.detail === "clock", "a ten-minute battle sent at once cannot have been played (clock)");
  await su("update highland.hs_runs set started_at = started_at - interval '20 minutes' where id = $1", [b0.run_id]);
  const refuse = [
    [{ ...good, lives: 21 }, "lives or waves", "more defenders than the difficulty has"],
    [{ ...good, lives: -1 }, "lives or waves", "fewer than none"],
    [{ ...good, waves: 9 }, "lives or waves", "a win short of the battlefield's length"],
    [{ ...good, sim_sec: 179 }, "time", "a clock under nine tenths of min"],
    [{ ...good, sim_sec: 6 * 3600 + 1 }, "time", "a clock over six hours"],
    [{ ...good, earned: 5501 }, "gold", "more gold than the battle pays"],
    [{ ...good, spent: 3001 }, "gold", "more spent than earned"],
    [{ ...good, spent: 0 }, "gold", "a win with nothing spent"],
    [{ ...good, won: false, lives: 0, waves: 4 }, "a defeat", "a campaign defeat is not a score"],
  ];
  for (const [st, detail, what] of refuse) {
    const e = await err(rpc(U.A, "hs_score_submit", { p_run: b0.run_id, p_stats: st }));
    ok(e && e.msg === "score_implausible" && e.detail === detail, "refused: " + what + " (" + (e ? e.msg + "/" + e.detail : "taken") + ")");
  }
  for (const [st, what] of [[{ ...good, won: "maybe" }, "won is not a boolean"], [{ ...good, lives: "many" }, "lives is not a number"],
      [{ ...good, loadout: "gold" }, "a loadout that does not exist"], [{ won: true }, "numbers missing"], ["[1]", "not an object"]]) {
    eq(await errMsg(rpc(U.A, "hs_score_submit", { p_run: b0.run_id, p_stats: st })), "stats_invalid", "refused: " + what);
  }
  const a1 = await rpc(U.A, "hs_score_submit", { p_run: b0.run_id, p_stats: good });
  ok(a1.accepted && a1.score === 8800 && a1.stars === 3, "the spec's example scores 4000 + 3000 + 750 + 1050 = 8800, three stars");
  ok(a1.board === "c:erebuni:1:std:1" && a1.best_all && a1.best_week && a1.rank_all === 1 && a1.total_all === 1 && a1.rank_week === 1,
    "it goes on board c:erebuni:1:std:1 (the battlefield's rev, RULINGS S4), first of one, all time and this week");
  eq(await errMsg(rpc(U.A, "hs_score_submit", { p_run: b0.run_id, p_stats: good })), "run_finished", "a run posts once");
  eq(await errMsg(rpc(U.A, "hs_score_submit", { p_run: crypto.randomUUID(), p_stats: good })), "run_unknown", "a run that does not exist");
  const bB = await runBegin(U.B, "campaign", "erebuni", 1, "2");
  eq(await errMsg(rpc(U.A, "hs_score_submit", { p_run: bB.run_id, p_stats: good })), "run_unknown", "A cannot post on B's run");
  await su("update highland.hs_runs set started_at = started_at - interval '31 days' where id = $1", [bB.run_id]);
  eq(await errMsg(rpc(U.B, "hs_score_submit", { p_run: bB.run_id, p_stats: good })), "run_expired", "a run begun over 30 days ago");
  ok(/permission denied/.test(await errMsg(as(U.A, "select flags from highland.hs_scores"))), "a player cannot read his flags");
  // the table of score cases, the same as unit.js holds the page's scoreOf to
  for (const c of ref.SCORE_CASES) {
    const r = await play(U.S, "2", "erebuni", 1, { ...c.stats, loadout: "open" });
    ok(r.score === c.score && r.stars === c.stars && JSON.stringify(r.flags) === JSON.stringify(c.flags),
      "score table: " + c.what + " (got " + JSON.stringify([r.score, r.stars, r.flags, r.error]) + ", wanted " + JSON.stringify([c.score, c.stars, c.flags]) + ")");
    ok(ref.scoreOf(c.stats, ref.SCORE_BOUNDS) === c.score, "and the reference arithmetic agrees: " + c.what);
  }
  // best of, ranks and ties
  let r = await play(U.A, "2", "erebuni", 1, { ...good, lives: 15 });
  ok(r.score < 8800, "A's lower score is taken");
  eq((await rpc(U.A, "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_loadout: "std", p_ruleset: "2" })).rows[0].score, 8800, "but A's board row keeps his best");
  r = await play(U.B, "2", "erebuni", 1, { ...good, lives: 10, sim_sec: 900, spent: 3000 });
  eq(r.score, 5500, "B scores 5500");
  r = await play(U.C, "2", "erebuni", 1, { ...good, lives: 10, sim_sec: 900, spent: 3000 });
  const board = await rpc(U.C, "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_loadout: "std", p_ruleset: "2" });
  eq(board.rows.map(x => [x.rank, x.name, x.score]), [[1, "Արամ Aram", 8800], [2, "Bagrat II", 5500], [3, "Нарек", 5500]], "ranks: equal scores rank by who got there first");
  ok(board.me.rank === 3 && board.total === 3 && board.rows[2].me === true && board.rows[0].me === false, "the caller's own row and rank come with the board");
  ok(board.rows.every(x => !("uid" in x) && !("id" in x)), "a player's board rows carry no account or score ids");
  ok(board.rows.every(x => typeof x.lives === "number" && typeof x.sec === "number" && typeof x.at === "string"), "rows carry defenders kept, the clock and the time");
  const vis = await rpc(null, "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_loadout: "std", p_ruleset: "2" });
  ok(vis.rows.length === 3 && vis.me === null, "a visitor reads the board and has no rank");
  ok((await rpc(null, "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_loadout: "std", p_ruleset: "2", p_limit: 1 })).rows.length === 1, "a board of one row");
  // Standard and Open, rulesets and revs (RULINGS S4), staging
  const openB = await rpc(U.A, "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_loadout: "open", p_ruleset: "2" });
  ok(openB.board === "c:erebuni:1:open:1" && openB.rows.length === 1 && openB.rows[0].name === "Sargis", "the Open board is another board");
  r = await play(U.D, "3", "erebuni", 1, { ...good, lives: 18 });
  ok(r.board === "c:erebuni:1:std:1", "ruleset 3 leaves Erebuni's rev alone: its score joins the same board");
  eq((await rpc(null, "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_loadout: "std", p_ruleset: "2" })).rows.length, 4, "seen from ruleset 2's side too");
  r = await play(U.D, "2", "tushpa", 1, { ...good, waves: 12, sim_sec: 700 });
  const r3 = await play(U.D, "3", "tushpa", 1, { ...good, waves: 12, sim_sec: 700 });
  ok(r.board === "c:tushpa:1:std:1" && r3.board === "c:tushpa:1:std:2", "ruleset 3 moved Tushpa's rev: Tushpa's boards start fresh");
  // RULINGS S2: a resumed battle posts lives_board, which may be 0 on a win; the stars come from what is posted
  r = await play(U.D, "2", "erebuni", 1, { ...good, lives: 0 });
  ok(r.score === ref.scoreOf({ ...good, lives: 0 }, ref.boundsOf(R2, "erebuni", 1)) && r.stars === 1 && r.board === "c:erebuni:1:std:1",
    "a win posted with 0 defenders (a resumed battle's lives_board) is taken, one star (" + JSON.stringify([r.score, r.stars, r.error]) + ")");
  // RULINGS S4: the board's rev is the published ruleset's, never the client's
  r = await play(U.D, "2", "erebuni", 1, { ...good, lives: 17, rev: 99 });
  eq(r.board, "c:erebuni:1:std:1", "a rev sent in p_stats is ignored: the board is the ruleset's rev 1");
  const rn = await play(U.D, "3-next", "erebuni", 1, { ...good, lives: 19 });
  ok(rn.board === "c:erebuni:1:std:1:next", "a staging ruleset's scores go on a board of their own (:next)");
  eq((await rpc(null, "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_loadout: "std", p_ruleset: "3-next" })).rows.length, 1, "which the staging page reads");
  eq((await rpc(null, "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_loadout: "std", p_ruleset: "3" })).rows.length, 4, "and the live board does not show");
  const unk = await rpc(null, "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_loadout: "std", p_ruleset: "77" });
  ok(unk.ruleset_unknown === true && unk.rows.length === 0 && unk.total === 0, "a ruleset the server lacks answers an empty board");
  eq(await errMsg(rpc(null, "hs_board", { p_mode: "campaign", p_level: "nowhere", p_diff: 1, p_loadout: "std", p_ruleset: "2" })), "board_unknown", "a battlefield the ruleset lacks");
  eq(await errMsg(rpc(null, "hs_board", { p_mode: "arena" })), "mode_unknown", "a board mode that does not exist");
  // the week: this week's key across a Sunday midnight UTC, and a new week's board starts empty
  const wk = await su(`select highland._week_key('2026-11-15 23:59:59+00') a, highland._week_key('2026-11-16 00:00:00+00') b, highland._week_key('2026-11-16 00:00:00+01') c`);
  ok(wk[0].a === "w:2026-11-09" && wk[0].b === "w:2026-11-16" && wk[0].c === "w:2026-11-09", "the week turns at Monday 00:00 UTC, not at local midnight");
  const now = new Date((await su("select extract(epoch from pg_catalog.now()) as e"))[0].e * 1000);
  const toMonday = ((8 - now.getUTCDay()) % 7 || 7) * 86400 - (now.getUTCHours() * 3600 + now.getUTCMinutes() * 60 + now.getUTCSeconds()) + 60;
  await setClock(toMonday + " seconds");
  const wkB = await rpc(null, "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_loadout: "std", p_ruleset: "2", p_period: "week" });
  ok(wkB.rows.length === 0 && wkB.period !== "w:" + now.toISOString().slice(0, 10), "on Monday the week's board starts empty (" + wkB.period + ")");
  eq((await rpc(null, "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_loadout: "std", p_ruleset: "2" })).rows.length, 4, "the all-time board keeps everyone");
  r = await play(U.B, "2", "erebuni", 1, { ...good, lives: 12, sim_sec: 900 });
  const wkB2 = await rpc(U.B, "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_loadout: "std", p_ruleset: "2", p_period: "week" });
  ok(wkB2.rows.length === 1 && wkB2.me.rank === 1, "B's score on Monday leads the new week");
  await setClock("");
  // a hidden player, a removed score
  await rpc(U.AD, "hs_admin_moderate", { p_user: U.A, p_hidden: true });
  const hid = await rpc(null, "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_loadout: "std", p_ruleset: "2" });
  ok(hid.rows.length === 3 && hid.total === 3 && !hid.rows.some(x => x.name === "Արամ Aram"), "a hidden player is on no board and in no total");
  await rpc(U.AD, "hs_admin_moderate", { p_user: U.A, p_hidden: false });
  const adm = await rpc(U.AD, "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_loadout: "std", p_ruleset: "2" });
  ok(adm.rows.length === 4 && adm.rows.every(x => typeof x.id === "number" && typeof x.uid === "string"), "an admin's rows carry the score and account ids");
  await rpc(U.AD, "hs_admin_remove_score", { p_score: adm.rows.find(x => x.name === "Արամ Aram").id });
  const after = await rpc(null, "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_loadout: "std", p_ruleset: "2" });
  const aRow = after.rows.find(x => x.name === "Արամ Aram");
  ok(aRow && aRow.score < 8800 && aRow.score > 7000, "a removed score: the player's next best takes its place (" + (aRow && aRow.score) + ")");
  eq(await errMsg(rpc(U.AD, "hs_admin_remove_score", { p_score: 999999 })), "score_unknown", "removing a score that does not exist");
  eq(await errMsg(rpc(U.AD, "hs_admin_moderate", { p_user: crypto.randomUUID(), p_hidden: true })), "user_unknown", "moderating a player who does not exist");
  await rpc(U.AD, "hs_admin_moderate", { p_user: U.C, p_hidden: false, p_name: "Narek" });
  eq((await rpc(U.C, "hs_profile_get", {})).name, "Narek", "the admin renames a player");
  eq(await errMsg(rpc(U.AD, "hs_admin_moderate", { p_user: U.C, p_hidden: false, p_name: "<x>" })), "name_chars", "under the same name rule");
  eq(await errMsg(rpc(U.AD, "hs_admin_moderate", { p_user: U.C, p_hidden: false, p_name: "Bagrat II" })), "name_taken", "and a name another player holds is name_taken, not a raw error");
  // rate limits: 60 runs an hour, 40 results an hour
  let last = "";
  await rpc(U.R, "hs_profile_get", {});
  for (let i = 0; i < 61; i++) last = await errMsg(runBegin(U.R, "campaign", "erebuni", 1, "2"));
  eq(last, "rate_limited", "the 61st run in an hour is refused");
  // (a call that fails is rolled back with its counter, as every PostgREST call is one transaction: what is
  // limited is what is stored)
  for (let i = 0; i < 3; i++) last = await errMsg(rpc(U.R, "hs_score_submit", { p_run: crypto.randomUUID(), p_stats: good }));
  eq(last, "run_unknown", "a refused result stores nothing, its counter included");
  await rpc(U.Q, "hs_profile_set_name", { p_name: "Quick Poster" });
  let n = 0;
  for (let i = 0; i < 41; i++) { const x = await play(U.Q, "2", "erebuni", 1, good); if (x.score) n++; else last = x.error; }
  ok(n === 40 && last === "rate_limited", "the 41st result in an hour is refused (" + n + " taken, then " + last + ")");
});

group("daily", async () => {
  const today = await serverDay(), dn = dayNumber(today);
  const pick = ref.dailyOf(R2.daily, dn);
  const st = await rpc(U.A, "hs_daily_status", { p_ruleset: "2" });
  ok(st.day === today && st.level === pick.level && st.twist === pick.twist && st.attempts === 3 && st.used === 0 && st.waves === 12 && st.diff === 1,
    "today's challenge is the page's arithmetic: " + pick.level + ", " + pick.twist);
  ok(st.ends_in > 0 && st.ends_in <= 86400, "and says when the next one comes");
  ok((await rpc(null, "hs_daily_status", { p_ruleset: "2" })).used === 0, "a visitor reads today's challenge");
  eq(await errMsg(rpc(null, "hs_daily_status", { p_ruleset: "77" })), "ruleset_unknown", "under a ruleset the server lacks");
  const other = pick.level === "erebuni" ? "tushpa" : "erebuni";
  eq(await errMsg(runBegin(U.A, "daily", other, 1, "2", pick.twist)), "daily_mismatch", "a daily on another battlefield");
  eq(await errMsg(runBegin(U.A, "daily", pick.level, 1, "2", "noarchers")), "daily_mismatch", "a daily with a twist of one's own");
  eq(await errMsg(runBegin(U.A, "daily", pick.level, 2, "2", pick.twist)), "daily_mismatch", "a daily on another difficulty");
  const b = await (async () => { const out = []; for (let i = 0; i < 4; i++) out.push(await runBegin(U.A, "daily", pick.level, 1, "2", pick.twist)); return out; })();
  eq(b.map(x => x.attempts_left), [2, 1, 0, 0], "three attempts, then none");
  ok(b[3].ok === false && b[3].reason === "no_attempts", "a fourth attempt is turned away");
  const bd = ref.boundsOf(R2, pick.level, 1, pick.twist, true);
  await backRuns(U.A, "40 minutes");
  // a lost daily is scored by the waves it held of the daily's twelve (RULINGS S3)
  const lost = await rpc(U.A, "hs_score_submit", { p_run: b[0].run_id, p_stats: { won: false, lives: 0, waves: 5, sim_sec: 300, spent: 900, earned: 2000 } });
  ok(lost.score === Math.floor(4000 * 5 / 12) && lost.stars === 0 && lost.board === "d:" + today, "a loss on wave 6 of 12 scores floor(4000 * 5 / 12) = 1666 on the day's board");
  ok(lost.rank_week === null && lost.total_week === null, "a daily has no week's board");
  const lost6 = await rpc(U.A, "hs_score_submit", { p_run: b[2].run_id, p_stats: { won: false, lives: 0, waves: 6, sim_sec: 350, spent: 900, earned: 2000 } });
  eq(lost6.score, 2000, "a loss with half the daily held scores floor(4000 * 6 / 12) = 2000");
  eq(await errMsg(rpc(U.A, "hs_score_submit", { p_run: b[1].run_id, p_stats: { won: false, lives: 0, waves: 12, sim_sec: 900, spent: 900, earned: 2000 } })),
    "score_implausible", "a defeat with all twelve waves cleared");
  eq(await errMsg(rpc(U.A, "hs_score_submit", { p_run: b[1].run_id, p_stats: { won: true, lives: 10, waves: 10, sim_sec: 900, spent: 900, earned: 2000 } })),
    "score_implausible", "a win of the campaign's ten waves: a daily is daily.waves long (RULINGS S5)");
  eq(await errMsg(rpc(U.A, "hs_score_submit", { p_run: b[1].run_id, p_stats: { won: true, lives: 10, waves: 12, sim_sec: 900, spent: 900, earned: bd.earnMax + 1 } })),
    "score_implausible", "more gold than the daily's own table pays (" + bd.earnMax + ")");
  eq(await errMsg(rpc(U.A, "hs_score_submit", { p_run: b[1].run_id, p_stats: { won: true, lives: 10, waves: 12, sim_sec: Math.floor(bd.min * 0.9) - 1, spent: 900, earned: 2000 } })),
    "score_implausible", "faster than the daily's own min");
  const won = await rpc(U.A, "hs_score_submit", { p_run: b[1].run_id, p_stats: { won: true, lives: Math.min(10, bd.lives), waves: 12, sim_sec: bd.slow, spent: 1000, earned: 2000, loadout: "open" } });
  const want = ref.scoreOf({ won: true, lives: Math.min(10, bd.lives), sim_sec: bd.slow, spent: 1000, earned: 2000 }, bd);
  ok(won.score === want, "a won daily is scored on the daily's own pars (" + won.score + ", wanted " + want + ")");
  ok((await su("select loadout from highland.hs_scores where run_id = $1", [b[1].run_id]))[0].loadout === "std", "a daily is always standard, whatever is posted");
  const st2 = await rpc(U.A, "hs_daily_status", { p_ruleset: "2" });
  ok(st2.used === 3 && st2.best === want && st2.rank === 1 && st2.total === 1, "the status counts three attempts used and the best");
  for (const c of ref.LOST_CASES) eq(ref.scoreOf({ won: false, waves: c.cleared }, { waves: 12 }), c.score, "reference: a loss with " + c.cleared + " of 12 cleared");
  // staging: attempts and the board of the staging channel are its own
  const sn = await rpc(U.A, "hs_daily_status", { p_ruleset: "3-next" });
  ok(sn.used === 0, "the staging page's daily counts its own attempts");
  const bn = await runBegin(U.A, "daily", sn.level, 1, "3-next", sn.twist);
  ok(bn.ok && bn.attempts_left === 2, "and begins one of them");
  await backRuns(U.A, "40 minutes");
  const ln = await rpc(U.A, "hs_score_submit", { p_run: bn.run_id, p_stats: { won: false, lives: 0, waves: 3, sim_sec: 200, spent: 100, earned: 900 } });
  ok(ln.board === "d:" + today + ":next" && ln.score === 1000, "on the day's staging board, scored floor(4000 * 3 / 12) = 1000");
  eq((await rpc(null, "hs_board", { p_mode: "daily" })).rows.length, 1, "the live day's board holds only the live score");
  eq((await rpc(null, "hs_board", { p_mode: "daily", p_ruleset: "3-next" })).rows.length, 1, "the staging day's board holds its own");
  // one day's board for the whole channel: a page on an older ruleset whose daily would be another battle is
  // turned away once a newer ruleset is published, and the newer one's page plays it
  const R8 = JSON.parse(JSON.stringify(R3));
  for (const k of Object.keys(R8.daily.levels)) R8.daily.levels[k].slow += 50;
  await rpc(U.AD, "hs_admin_publish_ruleset", { p_id: "8-next", p_data: R8 });
  const eOld = await err(runBegin(U.B, "daily", sn.level, 1, "3-next", sn.twist));
  ok(eOld && eOld.msg === "daily_mismatch" && eOld.detail === "an older ruleset", "a daily under an older ruleset with other tables than the newest: daily_mismatch");
  const b8 = await runBegin(U.B, "daily", sn.level, 1, "8-next", sn.twist);
  ok(b8.ok === true, "the newest ruleset's daily begins");
  eq((await runBegin(U.B, "daily", pick.level, 1, "2", pick.twist)).ok, true, "and the live channel is not touched by a staging ruleset");
  await su("delete from highland.hs_runs where ruleset = '8-next' or (user_id = $1 and mode = 'daily')", [U.B]);
  await su("delete from highland.hs_rulesets where id = '8-next'");
  // the bounds of a twist
  const bb = await su(`select (highland._bounds($1::jsonb, 'erebuni', 1, 'few', true)).lives a, (highland._bounds($1::jsonb, 'erebuni', 1, 'thin', true)).earn_max b,
      (highland._bounds($1::jsonb, 'erebuni', 1, null, false)).earn_max c, (highland._bounds($1::jsonb, 'erebuni', 1, 'thin', true)).waves d`, [JSON.stringify(R2)]);
  ok(bb[0].a === 12 && bb[0].b === 3200 && bb[0].c === 5500 && bb[0].d === 12, "Few defenders sets 12; Thin purse scales the daily's purse; the campaign's is its own");
  // the next day: a new challenge, the attempts back, yesterday's board kept
  await setClock("1 day");
  const tomorrow = dayString(dn + 1), p2 = ref.dailyOf(R2.daily, dn + 1);
  const st3 = await rpc(U.A, "hs_daily_status", { p_ruleset: "2" });
  ok(st3.day === tomorrow && st3.level === p2.level && st3.twist === p2.twist && st3.used === 0 && st3.best === null, "the day changes, and the challenge with it");
  ok(p2.level !== pick.level, "never the same battlefield two days running");
  eq((await rpc(null, "hs_board", { p_mode: "daily" })).rows.length, 0, "today's board starts empty");
  const y = await rpc(null, "hs_board", { p_mode: "daily", p_day: today });
  ok(y.rows.length === 1 && y.rows[0].score === want && y.board === "d:" + today, "yesterday's board is still there");
  // a day whose twist is Few defenders: more than 12 defenders is refused
  let fewDay = null;
  for (let d = dn + 1; d < dn + 40; d++) if (ref.dailyOf(R2.daily, d).twist === "few") { fewDay = d; break; }
  await setClock((fewDay - dn) + " days");
  const pf = ref.dailyOf(R2.daily, fewDay);
  const bf = await runBegin(U.B, "daily", pf.level, 1, "2", pf.twist);
  await backRuns(U.B, "40 minutes");
  eq(await errMsg(rpc(U.B, "hs_score_submit", { p_run: bf.run_id, p_stats: { won: true, lives: 13, waves: 12, sim_sec: 600, spent: 900, earned: 2000 } })),
    "score_implausible", "on a Few defenders day, 13 defenders cannot be");
  ok((await rpc(U.B, "hs_score_submit", { p_run: bf.run_id, p_stats: { won: true, lives: 12, waves: 12, sim_sec: 600, spent: 900, earned: 2000 } })).stars === 3,
    "12 of 12 is all of them: three stars");
  await setClock("");
  // the pick: the page's arithmetic for every day of a year, three pool sizes, with skips
  const pools = [
    { pool: Array.from({ length: 17 }, (_, i) => "b" + i), twists: ["thin", "swift", "iron", "few", "quiet", "noballista"], skip: { b3: ["few"], b7: ["few", "quiet"] } },
    { pool: Array.from({ length: 5 }, (_, i) => "b" + i), twists: Array.from({ length: 12 }, (_, i) => "t" + i), skip: { b0: ["t0", "t1", "t2"] } },
    { pool: ["a", "b", "c"], twists: ["x", "y"], skip: {} },
  ];
  for (const p of pools) {
    p.k = ref.kOf(p.pool.length); p.j = ref.jOf(p.twists.length);
    const rows = await su(`select g, (highland._daily_pick(jsonb_build_object('daily', $1::jsonb), (date '1970-01-01' + g))).* from generate_series($2::int, $2::int + 364) g order by g`,
      [JSON.stringify(p), dn]);
    const bad = rows.filter(x => { const w = ref.dailyOf(p, x.g); return w.level !== x.level_id || w.twist !== x.twist; });
    ok(bad.length === 0, "the server's pick equals the page's for 365 days, " + p.pool.length + " battlefields by " + p.twists.length + " twists (" + bad.length + " differ)");
    const skipped = rows.filter(x => (p.skip[x.level_id] || []).includes(x.twist));
    ok(skipped.length === 0, "and never serves a twist a battlefield skips");
  }
  for (const m of [6, 12]) {
    const p = { pool: Array.from({ length: 17 }, (_, i) => "b" + i), twists: Array.from({ length: m }, (_, i) => "t" + i), k: 5, j: ref.jOf(m) };
    const rows = await su(`select g, (highland._daily_pick(jsonb_build_object('daily', $1::jsonb), (date '1970-01-01' + g))).* from generate_series($2::int, $2::int + $3::int - 1) g order by g`,
      [JSON.stringify(p), dn, 2 * 17 * m]);
    const first = rows.slice(0, 17 * m), seen = new Set(first.map(x => x.level_id + "/" + x.twist));
    ok(seen.size === 17 * m, "over 17 x " + m + " days every battlefield meets every twist exactly once");
    let rep = 0; for (let i = 1; i < rows.length; i++) if (rows[i].level_id === rows[i - 1].level_id || rows[i].twist === rows[i - 1].twist) rep++;
    ok(rep === 0, "and over two cycles neither the battlefield nor the twist repeats on consecutive days");
  }
});

// the game's own tables, as its stats page sends them: ruleset 2 went out with the November builds, ruleset 3 moved ten
// plots on four battlefields (polish 369). The server must take 3 beside 2, start those four boards fresh and keep the rest
group("the game's rulesets", async () => {
  await setClock("");
  const table = n => JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "..", "..", "docs", "specs", "balance", "ruleset-" + n + ".json"), "utf8"));
  const G2 = table(2), G3 = table(3), moved = ["erebuni", "avarayr", "tashir", "sevan"];
  // (on the staging channel, under ids of their own, and taken away again: the groups after this one see none of it)
  eq((await rpc(U.AD, "hs_admin_publish_ruleset", { p_id: "g2-next", p_data: G2 })).ok, true, "the server takes the game's ruleset 2");
  eq((await rpc(U.AD, "hs_admin_publish_ruleset", { p_id: "g3-next", p_data: G3 })).ok, true, "and the game's ruleset 3 beside it");
  const revs = await su("select l.k, a.data -> 'levels' -> l.k ->> 'rev' as was, b.data -> 'levels' -> l.k ->> 'rev' as now from highland.hs_rulesets a, highland.hs_rulesets b, jsonb_object_keys(b.data -> 'levels') l(k) where a.id = 'g2-next' and b.id = 'g3-next'");
  ok(revs.length === 17 && revs.every(r => (r.was !== r.now) === moved.includes(r.k)), "exactly the four battlefields whose plots moved start a fresh board: " + revs.filter(r => r.was !== r.now).map(r => r.k).join(", "));
  // and a battle begun under each is posted where that says
  for (const lv of ["erebuni", "tushpa"]) {
    const at = {};
    for (const id of ["g2-next", "g3-next"]) {
      const r = await rpc(U.B, "hs_run_begin", { p_mode: "campaign", p_level: lv, p_diff: 1, p_ruleset: id });
      at[id] = (await su("select highland._campaign_board(level_id, diff, 'std', rev, channel) as b from highland.hs_runs where id = $1", [r.run_id]))[0].b;
    }
    ok((at["g2-next"] === at["g3-next"]) === !moved.includes(lv), lv + ": a battle of 2 is posted to " + at["g2-next"] + ", of 3 to " + at["g3-next"]);
  }
  await su("delete from highland.hs_runs where ruleset in ('g2-next', 'g3-next')");
  await su("delete from highland.hs_rulesets where id in ('g2-next', 'g3-next')");
});

// the Daily tab's answer (P6, migration 008): attempts left, a ruleset gone stale, yesterday's first three; and the
// pick of the game's own published daily (docs/specs/balance/ruleset-3.json, the page's rulesetData().daily) for a
// year and a day, skip lists included
group("daily tab", async () => {
  await setClock("");
  const today = await serverDay(), dn = dayNumber(today);
  // a fresh day for this group's own players: the clock moved past every day the daily group used
  await setClock("60 days");
  const d0 = dn + 60, day0 = dayString(d0), p0 = ref.dailyOf(R2.daily, d0);
  let st = await rpc(U.C, "hs_daily_status", { p_ruleset: "2" });
  ok(st.day === day0 && st.attempts_left === 3 && st.used === 0 && st.stale === false, "a player's status: three attempts left, the ruleset current (" + JSON.stringify(st).slice(0, 160) + ")");
  for (const [who, what] of [[null, "a visitor"], [U.N, "an account with no name (no player)"]]) {
    const v = await rpc(who, "hs_daily_status", { p_ruleset: "2" });
    ok(v.attempts_left === null && v.used === 0 && v.best === null && v.rank === null && v.level === p0.level, what + " reads the day with no attempts of his own");
  }
  const yd = ref.dailyOf(R2.daily, d0 - 1);
  ok(st.yesterday && st.yesterday.day === dayString(d0 - 1) && st.yesterday.level === yd.level && st.yesterday.twist === yd.twist && st.yesterday.total === 0 &&
    Array.isArray(st.yesterday.rows) && st.yesterday.rows.length === 0, "yesterday's challenge is the arithmetic's, its board empty: " + JSON.stringify(st.yesterday));
  // four players post today; the next day the status names yesterday's first three, best first, a hidden one left out
  const winOf = (lives, sec) => ({ won: true, lives, waves: 12, sim_sec: sec, spent: 1000, earned: 2000 });
  const posted = {};
  // (C's result goes on a connection of its own whose first call it is, as a pooled PostgREST connection may be:
  // hs_score_submit before 008 failed there for a daily, reading a week's rank it had not assigned)
  const fresh = await DBH.client(DBN, "authenticator");
  try {
    for (const [who, lives, sec] of [[U.C, 12, 700], [U.D, 11, 650], [U.A, 9, 800], [U.B, 12, 600]]) {
      const b = await runBegin(who, "daily", p0.level, 1, "2", p0.twist);
      ok(b.ok === true, "a daily begins for each player");
      await su("update highland.hs_runs set started_at = started_at - interval '40 minutes' where id = $1", [b.run_id]);
      const e = await err(rpc(who, "hs_score_submit", { p_run: b.run_id, p_stats: winOf(lives, sec) }, who === U.C ? { conn: fresh } : {}).then(r => { posted[who] = r.score; }));
      ok(!e, "a daily's result is accepted" + (who === U.C ? " as a fresh connection's first call" : "") + (e ? " (" + e.msg + ")" : ""));
    }
  } finally { await fresh.end(); }
  st = await rpc(U.C, "hs_daily_status", { p_ruleset: "2" });
  ok(st.attempts_left === 2 && st.used === 1 && st.best === posted[U.C] && st.total === 4, "after one attempt: two left, the best and the board's size");
  await rpc(U.AD, "hs_admin_moderate", { p_user: U.B, p_hidden: true });
  await setClock("61 days");
  st = await rpc(null, "hs_daily_status", { p_ruleset: "2" });
  const want = [[U.C, posted[U.C]], [U.D, posted[U.D]], [U.A, posted[U.A]]].sort((a, b) => b[1] - a[1]);
  const names = (await su("select user_id::text u, name from highland.hs_profiles where user_id = any ($1::uuid[])", [[U.A, U.C, U.D]])).reduce((m, r) => (m[r.u] = r.name, m), {});
  eq(st.yesterday.rows.map(r => [r.rank, r.name, r.score]), want.map(([u, s], i) => [i + 1, names[u], s]), "yesterday's first three by score, the hidden player left out");
  ok(st.yesterday.total === 3 && st.yesterday.level === p0.level && st.yesterday.twist === p0.twist && st.yesterday.day === day0, "yesterday's size and its battle");
  ok(st.yesterday.rows.every(r => Object.keys(r).sort().join() === "name,rank,score"), "yesterday's rows carry rank, name and score only (no account id)");
  const adm = await rpc(U.AD, "hs_daily_status", { p_ruleset: "2" });
  ok(adm.yesterday.rows.every(r => !("uid" in r) && !("id" in r)), "not even for an admin");
  await rpc(U.AD, "hs_admin_moderate", { p_user: U.B, p_hidden: false });
  st = await rpc(null, "hs_daily_status", { p_ruleset: "2" });
  ok(st.yesterday.rows.length === 3 && st.yesterday.total === 4 && st.yesterday.rows[0].score === Math.max(...Object.values(posted)), "shown again, he leads; three rows at the most");
  // stale: a newer live ruleset whose daily is another battle today turns the older page away, and says so first
  const R9 = JSON.parse(JSON.stringify(R2));
  for (const k of Object.keys(R9.daily.levels)) R9.daily.levels[k].slow += 50;
  // (a battlefield whose battle changed with its rev kept is refused at the publish: every rev is moved)
  for (const k of Object.keys(R9.levels)) R9.levels[k].rev = (R9.levels[k].rev || 1) + 7;
  await rpc(U.AD, "hs_admin_publish_ruleset", { p_id: "9", p_data: R9 });
  const s2 = await rpc(U.C, "hs_daily_status", { p_ruleset: "2" }), s9 = await rpc(U.C, "hs_daily_status", { p_ruleset: "9" });
  const pt = ref.dailyOf(R2.daily, d0 + 1);
  const e2 = await err(runBegin(U.C, "daily", pt.level, 1, "2", pt.twist));
  ok(s2.stale === true && e2 && e2.msg === "daily_mismatch" && e2.detail === "an older ruleset", "the older ruleset's status says stale, as hs_run_begin turns it away");
  ok(s9.stale === false && (await runBegin(U.C, "daily", pt.level, 1, "9", pt.twist)).ok === true, "the newest's says current, and begins");
  // a newer ruleset that leaves today's daily alone (only a campaign battlefield's par moved): not stale
  const R10 = JSON.parse(JSON.stringify(R9));
  R10.levels.erebuni.d[1].slow += 10; R10.levels.erebuni.rev++;
  await rpc(U.AD, "hs_admin_publish_ruleset", { p_id: "10", p_data: R10 });
  ok((await rpc(U.C, "hs_daily_status", { p_ruleset: "9" })).stale === false, "a newer ruleset with the same daily: the older page's daily is current");
  ok((await rpc(U.C, "hs_daily_status", { p_ruleset: "3-next" })).stale === false, "and a live ruleset never makes a staging page stale");
  // the helpers agree with hs_run_begin's own comparison on every day of a month
  const sameRows = await su(`select g, highland._daily_same($1::jsonb, $2::jsonb, date '1970-01-01' + g) s from generate_series($3::int, $3::int + 29) g`, [JSON.stringify(R2), JSON.stringify(R9), d0]);
  ok(sameRows.every(r => r.s === false), "_daily_same: R2 and R9 never make the same daily (every table differs)");
  ok((await su(`select highland._daily_same($1::jsonb, $1::jsonb, current_date) s`, [JSON.stringify(R2)]))[0].s === true, "_daily_same: a ruleset makes its own daily");
  await su("delete from highland.hs_runs where ruleset in ('9', '10')");
  await su("delete from highland.hs_rulesets where id in ('9', '10')");
  // two daily starts in flight either side of an hour's turn, two attempts used: exactly one begins (P6 review 1:
  // _rate_ok's row, the hour's, ordered nothing across hh:00, and both counted two used and began, a fourth attempt)
  {
    const dr = d0 + 5, pr = ref.dailyOf(R2.daily, dr), ds = dayString(dr);
    const offTo = async (iso) => (await su("select ($1::timestamptz - now())::text o", [iso]))[0].o;
    const c1 = await DBH.client(DBN, "authenticator"), c2 = await DBH.client(DBN, "authenticator");
    try {
      await setClock(await offTo(ds + "T10:20:00Z"));
      for (let i = 0; i < 2; i++) ok((await runBegin(U.D, "daily", pr.level, 1, "2", pr.twist)).ok === true, "the race's day: attempt " + (i + 1) + " begins");
      const begin = async (conn, at) => { await setClock(await offTo(at)); const p = rpc(U.D, "hs_run_begin", { p_mode: "daily", p_level: pr.level, p_diff: 1, p_ruleset: "2", p_twist: pr.twist }, { conn, hold: true }); return p; };
      const x = await begin(c1, ds + "T10:59:59Z");
      let yDone = false;
      const yP = begin(c2, ds + "T11:00:00.6Z").then(r => { yDone = true; return r; }, e => { yDone = true; throw e; });
      await new Promise(r => setTimeout(r, 400));
      ok(!yDone, "the second start waits while the first is in flight (the player's row held)");
      await x.commit();
      const y = await yP; await y.commit();
      const acc = [x.rows[0].r, y.rows[0].r].filter(r => r.ok === true).length;
      const n = (await su("select count(*)::int n from highland.hs_runs where user_id = $1 and mode = 'daily' and day = $2::date", [U.D, ds]))[0].n;
      ok(acc === 1 && n === 3 && y.rows[0].r.reason === "no_attempts", "across hh:00 exactly one of the two begins, and the day has three runs (" + acc + " began, " + n + " runs)");
    } finally { await c1.end(); await c2.end(); }
  }
  // yesterday's battle as it was fought: a ruleset published since that picks another daily for that day does not
  // rename it (its board's best names it; P6 review 6)
  {
    const Rx = JSON.parse(JSON.stringify(R2));
    Rx.daily.pool.reverse(); Rx.daily.twists.reverse();
    for (const k of Object.keys(Rx.levels)) Rx.levels[k].rev = (Rx.levels[k].rev || 1) + 9;
    await setClock("61 days");
    const was = ref.dailyOf(R2.daily, d0), now = ref.dailyOf(Rx.daily, d0);
    ok(was.level !== now.level || was.twist !== now.twist, "(the newer ruleset picks another daily for that day)");
    await rpc(U.AD, "hs_admin_publish_ruleset", { p_id: "11", p_data: Rx });
    const y = (await rpc(null, "hs_daily_status", { p_ruleset: "11" })).yesterday;
    ok(y.level === was.level && y.twist === was.twist && y.rows.length === 3, "yesterday's battle is the one fought on its board, not the newer ruleset's pick (" + JSON.stringify([y.level, y.twist]) + " fought, " + JSON.stringify([now.level, now.twist]) + " picked now)");
    await setClock("90 days");
    const e = (await rpc(null, "hs_daily_status", { p_ruleset: "11" })).yesterday, pk = ref.dailyOf(Rx.daily, d0 + 29);
    ok(e.total === 0 && e.level === pk.level && e.twist === pk.twist, "with nobody on yesterday's board, the pick names it");
    await su("delete from highland.hs_rulesets where id = '11'");
  }
  await setClock("");
  // the game's own daily as published (the page's rulesetData().daily): the server's pick equals the reference's,
  // and so the page's (unit.js and flow 8 hold the page to it), for 366 days from today, never a skipped pair
  const real = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "..", "..", "docs", "specs", "balance", "ruleset-3.json"), "utf8")).daily;
  const rows = await su(`select g, (highland._daily_pick(jsonb_build_object('daily', $1::jsonb), (date '1970-01-01' + g))).* from generate_series($2::int, $2::int + 365) g order by g`, [JSON.stringify(real), dn]);
  const bad = rows.filter(x => { const w = ref.dailyOf(real, x.g); return w.level !== x.level_id || w.twist !== x.twist; });
  ok(rows.length === 366 && bad.length === 0, "the game's daily: the server's pick equals the page's arithmetic for 366 days (" + bad.length + " differ)");
  ok(rows.every(x => !((real.skip || {})[x.level_id] || []).includes(x.twist)), "and never serves a pair the skip lists leave out");
  ok(rows.every((x, i) => i === 0 || x.level_id !== rows[i - 1].level_id), "and never the same battlefield two days running");
});

group("analytics", async () => {
  const ctx = (aid, sid, more) => ({ aid, sid, build: "2026-11-20", ruleset: "2", channel: "live", dev: "phone", os: "ios", browser: "safari", standalone: false, vw: 667, vh: 320, lang: "en", ref: "", ...more });
  const D1 = "11111111-1111-4111-8111-111111111111", D2 = "22222222-2222-4222-8222-222222222222";
  let r = await rpc(null, "hs_track", { p_ctx: ctx(D1, "sess-0001-abcd"), p_events: [
    { n: "page_load", q: 1, t: 1794000000000, p: {} }, { n: "gate_shown", q: 2, t: 1794000001000, p: { state: "signin" } }, { n: "Bad Name", q: 3 },
    { n: "x", q: 4 }, { n: "a".repeat(41), q: 5 }, { n: 7, q: 6 }, "page_load", { n: "wave_end", q: 7, p: [1, 2] }, { n: "wave_end", q: 8, p: null }] });
  ok(r.accepted === 3 && r.dropped === 6, "bad names, a bare string and props that are a list are skipped; null props are kept (" + JSON.stringify(r) + ")");
  eq(await errMsg(rpc(null, "hs_track", { p_ctx: ctx(D2, "sess-0001-abcd"), p_events: [{ n: "page_load" }] })), "ctx_invalid", "another device borrows a session id");
  for (const [c, what] of [[ctx("not-a-uuid", "sess-0002-x"), "a device id that is not a uuid"], [ctx(D2, "short"), "a session id too short"],
      [ctx(D2, "sess<0002>"), "a session id with markup"], [{ sid: "sess-0002-abcd" }, "no device id"]]) {
    eq(await errMsg(rpc(null, "hs_track", { p_ctx: c, p_events: [{ n: "page_load" }] })), "ctx_invalid", "refused: " + what);
  }
  eq(await errMsg(as(null, "select highland.hs_track($1::jsonb, '{}'::jsonb)", [JSON.stringify(ctx(D2, "sess-0002-abcd"))])), "ctx_invalid", "events that are not a list");
  eq(await errMsg(rpc(null, "hs_track", { p_ctx: ctx(D2, "sess-0002-abcd"), p_events: Array.from({ length: 51 }, (_, i) => ({ n: "page_load", q: i })) })), "batch_too_large", "a batch of 51 events");
  eq(await errMsg(rpc(null, "hs_track", { p_ctx: ctx(D2, "sess-0002-abcd"), p_events: Array.from({ length: 20 }, (_, i) => ({ n: "wave_end", q: i, p: { pad: "x".repeat(3500) } })) })),
    "batch_too_large", "a batch over 60 KB");
  eq((await rpc(null, "hs_track", { p_ctx: ctx(D2, "sess-0002-abcd"), p_events: [] })).accepted, 0, "an empty batch");
  r = await rpc(null, "hs_track", { p_ctx: ctx(D1, "sess-0001-abcd"), p_events: [
    { n: "defeat", q: 9, p: { lv: "erebuni", diff: 1, wave: 4, pad: "x".repeat(1500) } }, { n: "wave_end", q: 10, p: { pad: "x".repeat(5000) } },
    { n: "victory", q: 11, p: { lv: "erebuni", towers: { archer: 4, ballista: 3 }, speedS: { x1: 120 }, tray: ["a", "b"] } },
    { n: "victory", q: 12, p: { lv: "erebuni", deep: { a: { b: 1 } } } }, { n: "victory", q: 13, p: { lv: "erebuni", list: [{ a: 1 }] } }] });
  ok(r.accepted === 2 && r.dropped === 3, "1.5 KB kept, 5 KB not; one level of nesting kept, two levels not (RULINGS S8) (" + JSON.stringify(r) + ")");
  const facts = { lv: "stepanakert", diff: 2, mode: "campaign", ruleset: "2", rev: 1, loadout: "std", wave: 20, waves: 20, lives: 999999, lives_max: 999999,
    held: 999999, lives_board: 999999, stars: 3, sec: 999999, spent: 999999, earned: 999999, twist: null, through: "cavalry:3,spearman:2,raider:1,shield:4,archer:9,siege:2,tank:1", road: 0,
    legacy: false, resumed: 0, build: "2026-11-09", kitset: 1, ch: "republic", script: 20, beyond: 0, lost: 999999, returned: 999999, debt: 999999, cmdMet: 999999, cmdFelled: 999999,
    trickLost: { ambush: 999999, hidden: 999999, hunter: 999999, adapted: 999999 }, realS: 999999, speedS: { x1: 999999, x2: 999999, x4: 999999 }, idleS: 999999,
    left: 999999, refunds: 999999, from: { bounty: 999999, clear: 999999, interest: 999999, early: 999999, stores: 999999 },
    on: { build: 999999, rank: 999999, mastery: 999999, land: 999999, repair: 999999 }, towers: { archer: 999999, ballista: 999999, catapult: 999999, fire: 999999, drums: 999999, post: 999999 },
    masteries: 999999, built: 999999, sold: 999999, wrecks: 999999, plots: 999999, tray: "archer,ballista,catapult,fire,drums,post", ban: "",
    spells: { arrows: 999999, frost: 999999, wrath: 999999 }, calls: 999999, heroLevel: 999999, heroFalls: 999999, heroKills: 999999,
    council: { bows: 999999, engines: 999999, captains: 999999, heralds: 999999, stewards: 999999 }, power: 999999, early: 999999, auto: false, aided: false, tutorial: false };
  r = await rpc(null, "hs_track", { p_ctx: ctx(D1, "sess-0001-abcd"), p_events: [{ n: "victory", q: 14, p: facts }] });
  ok(r.accepted === 1, "gameplay's worst case of a battle's facts (" + JSON.stringify(facts).length + " characters) is kept");
  // an event sent again (the page's batch at closing, sent once more on the next load) is kept once
  r = await rpc(null, "hs_track", { p_ctx: ctx(D1, "sess-0001-abcd"), p_events: [{ n: "victory", q: 14, p: facts }, { n: "page_hide", q: 30, p: { where: "map" } }] });
  ok(r.accepted === 1 && r.dropped === 1, "an event sent again is kept once: the same visit and number (" + JSON.stringify(r) + ")");
  eq((await su("select count(*)::int n from highland.hs_events where sid = 'sess-0001-abcd' and seq = 14"))[0].n, 1, "one row for it");
  eq((await su("select indexdef from pg_indexes where indexname = 'hs_events_once'"))[0].indexdef.replace(/\s+/g, " ").replace(/highland\./g, ""),
    "CREATE UNIQUE INDEX hs_events_once ON hs_events USING btree (sid, seq) WHERE (seq > 0)", "each event of a visit once (events without a number are not held to it)");
  // the account joins the visit once signed in, and never another's
  await rpc(U.A, "hs_track", { p_ctx: ctx(D1, "sess-0001-abcd"), p_events: [{ n: "signed_in", q: 15, p: { provider: "google" } }] });
  eq((await su("select uid::text from highland.hs_sessions where sid = 'sess-0001-abcd'"))[0].uid, U.A, "the visit takes the account once signed in");
  await rpc(U.B, "hs_track", { p_ctx: ctx(D1, "sess-0001-abcd"), p_events: [{ n: "page_load", q: 16 }] });
  eq((await su("select uid::text from highland.hs_sessions where sid = 'sess-0001-abcd'"))[0].uid, U.A, "and keeps it when another account sends on it");
  ok(/permission denied/.test(await errMsg(as(U.A, "select count(*) from highland.hs_events"))), "a player cannot read events");
  // limits count events, not calls
  const D3 = "33333333-3333-4333-8333-333333333333";
  let acc = 0; for (let i = 0; i < 18; i++) acc += (await rpc(null, "hs_track", { p_ctx: ctx(D3, "sess-0003-cap"), p_events: Array.from({ length: 50 }, (_, j) => ({ n: "tower_built", q: i * 50 + j })) })).accepted;
  r = await rpc(null, "hs_track", { p_ctx: ctx(D3, "sess-0003-cap"), p_events: [{ n: "tower_built", q: 9999 }] });
  ok(acc === 900 && r.accepted === 0, "one device id: 900 events an hour, then not one more (" + acc + ")");
  acc = 0; for (let i = 0; i < 30; i++) acc += (await rpc(U.D, "hs_track", { p_ctx: ctx(D3, "sess-0004-user"), p_events: Array.from({ length: 50 }, (_, j) => ({ n: "tower_built", q: i * 50 + j })) })).accepted;
  r = await rpc(U.D, "hs_track", { p_ctx: ctx(D3, "sess-0004-user"), p_events: [{ n: "tower_built", q: 9999 }] });
  ok(acc === 1500 && r.accepted === 0, "a signed-in player: his own 1,500 an hour, from the same device too (" + acc + ")");
  await su("update highland.hs_config set value = '60' where key = 'ev_cap_hour'");
  await su("delete from highland.hs_rate where bucket like 'evanon:%'");
  const D4 = "44444444-4444-4444-8444-444444444444", D5 = "55555555-5555-4555-8555-555555555555";
  eq((await rpc(null, "hs_track", { p_ctx: ctx(D4, "sess-0005-pool"), p_events: Array.from({ length: 50 }, (_, g) => ({ n: "page_load", q: g })) })).accepted, 50, "fifty events inside a pool of sixty");
  eq((await rpc(null, "hs_track", { p_ctx: ctx(D5, "sess-0006-pool"), p_events: Array.from({ length: 11 }, (_, g) => ({ n: "page_load", q: g })) })).accepted, 0, "eleven more would pass the pool: dropped");
  eq((await rpc(null, "hs_track", { p_ctx: ctx(D5, "sess-0006-pool"), p_events: Array.from({ length: 10 }, (_, g) => ({ n: "page_load", q: 20 + g })) })).accepted, 10,
    "a dropped batch is not charged to the pool: ten more fill it exactly");
  eq((await rpc(null, "hs_track", { p_ctx: ctx(D5, "sess-0006-pool"), p_events: [{ n: "page_load", q: 1 }] })).accepted, 0, "and a single one after that is dropped (the pool counts events)");
  const before = (await su("select count(*)::int n from highland.hs_rate where bucket like 'ev:%'"))[0].n;
  for (let i = 0; i < 20; i++) await rpc(null, "hs_track", { p_ctx: ctx(crypto.randomUUID(), "sess-flood-" + i), p_events: [{ n: "page_load" }] });
  eq((await su("select count(*)::int n from highland.hs_rate where bucket like 'ev:%'"))[0].n, before, "once the pool is dry, made-up device ids add no rate rows");
  eq((await su("select count(*)::int n from highland.hs_sessions where sid like 'sess-flood-%'"))[0].n, 0, "nor visits");
  eq((await rpc(U.B, "hs_track", { p_ctx: ctx(D5, "sess-0007-user"), p_events: [{ n: "page_load", q: 1 }] })).accepted, 1, "a signed-in player is not starved by the visitors' pool");
  await su("update highland.hs_config set value = '20000' where key = 'ev_cap_hour'");
  // one device id flooding past its own 900 does not drain the pool for every other visitor
  await su("update highland.hs_config set value = '2000' where key = 'ev_cap_hour'");
  await su("delete from highland.hs_rate where bucket like 'evanon:%' or bucket like 'ev:%'");
  const D6 = "66666666-6666-4666-8666-666666666666";
  acc = 0; for (let i = 0; i < 60; i++) acc += (await rpc(null, "hs_track", { p_ctx: ctx(D6, "sess-0008-flood"), p_events: Array.from({ length: 50 }, (_, j) => ({ n: "tower_built", q: i * 50 + j })) })).accepted;
  const pool = (await su("select n from highland.hs_rate where bucket like 'evanon:%' and key = 'all'"))[0].n;
  ok(acc === 900 && pool === 900, "one device sends 3,000 events: 900 kept, and the pool is charged only those 900 (" + acc + ", pool " + pool + ")");
  eq((await rpc(null, "hs_track", { p_ctx: ctx(crypto.randomUUID(), "sess-0009-after"), p_events: [{ n: "page_load", q: 1 }] })).accepted, 1, "a new visitor after the flood is still counted");
  await su("update highland.hs_config set value = '20000' where key = 'ev_cap_hour'");
});

group("stats", async () => {
  // a small made-up history four hundred days from now, so that nothing earlier is in its window
  const base = 400;
  const at = d => setClock((base + d) + " days");
  // (old visits leave by themselves, now and then, on any call: here today's would look 400 days old)
  await su("update highland.hs_config set value = '5000' where key = 'ev_keep_days'");
  const ctx = (aid, sid, more) => ({ aid, sid, build: "b", ruleset: "2", channel: "live", dev: "phone", os: "ios", browser: "safari", ...more });
  const N1 = "a1000000-0000-4000-8000-000000000001", N2 = "a1000000-0000-4000-8000-000000000002",
    R1 = "a1000000-0000-4000-8000-000000000003", I1 = "a1000000-0000-4000-8000-000000000004", X1 = "a1000000-0000-4000-8000-000000000005";
  const U1 = "b1000000-0000-4000-8000-000000000001", U2 = "b1000000-0000-4000-8000-000000000002";
  await su("insert into auth.users (id, email) values ($1, 'u1@example.com'), ($2, 'u2@example.com')", [U1, U2]);
  await su("insert into auth.identities (provider, provider_id, user_id) values ('google', 'g-u1', $1), ('discord', 'd-u2', $2)", [U1, U2]);
  await at(0);
  await rpc(U1, "hs_profile_set_name", { p_name: "Ani Player" });
  const ev = (n, q, p) => ({ n, q, p: p || {} });
  await rpc(null, "hs_track", { p_ctx: ctx(N1, "st-n1-visit1"), p_events: [ev("page_load", 1, { progress: 0 }), ev("gate_shown", 2, { state: "signin" }), ev("provider_tapped", 3, { provider: "google" })] });
  await rpc(U1, "hs_track", { p_ctx: ctx(N1, "st-n1-visit1"), p_events: [ev("signed_in", 4, { provider: "google", standalone: true }), ev("battle_start", 5, { lv: "erebuni" }), ev("tutorial_done", 6),
    ev("wave_end", 7, { lv: "erebuni" }), ev("victory", 8, { lv: "erebuni", diff: 1, mode: "campaign", lives: 17, lives_max: 20, wave: 10, waves: 10 })] });
  await rpc(null, "hs_track", { p_ctx: ctx(N2, "st-n2-visit1", { dev: "desktop", os: "windows", browser: "chrome" }), p_events: [ev("page_load", 1, { progress: 0 }), ev("gate_shown", 2, { state: "signin" })] });
  await rpc(null, "hs_track", { p_ctx: ctx(R1, "st-r1-visit1", { dev: "tablet" }), p_events: [ev("page_load", 1, { progress: 5 }), ev("gate_shown", 2, { state: "signin" }), ev("provider_tapped", 3, { provider: "discord" })] });
  await rpc(U2, "hs_track", { p_ctx: ctx(R1, "st-r1-visit1", { dev: "tablet" }), p_events: [ev("battle_start", 4, { lv: "tushpa" }),
    ev("defeat", 5, { lv: "tushpa", diff: 1, mode: "campaign", lives: 0, lives_max: 20, wave: 4, waves: 12 }),
    ev("battle_quit", 6, { lv: "tushpa", diff: 1, wave: 2 }), ev("battle_back", 7, { lv: "tushpa" }), ev("battle_quit", 8, { lv: "erebuni", diff: 0, wave: 3 })] });
  await rpc(null, "hs_track", { p_ctx: ctx(I1, "st-i1-visit1"), p_events: [ev("page_load", 1, { progress: 0 }), ev("gate_shown", 2, { state: "inapp" })] });
  await rpc(null, "hs_track", { p_ctx: ctx(X1, "st-x1-next", { channel: "next" }), p_events: [ev("page_load", 1, { progress: 0 })] });
  await rpc(null, "hs_track", { p_ctx: ctx(X1, "st-x1-smoke", { channel: "smoke" }), p_events: [ev("page_load", 1, { progress: 0 })] });
  await at(1);
  await rpc(null, "hs_track", { p_ctx: ctx(N1, "st-n1-visit2"), p_events: [ev("page_load", 1, { progress: 1 })] });
  await at(7);
  await rpc(null, "hs_track", { p_ctx: ctx(N2, "st-n2-visit2", { dev: "desktop", os: "windows" }), p_events: [ev("page_load", 1, { progress: 0 })] });
  await at(8);
  const s = await rpc(U.AD, "hs_stats", { p_days: 30 });
  const f = Object.fromEntries(s.funnel.map(x => [x.step, [x.n, x.new, x.returning, x.inapp]]));
  eq(f, { page_load: [4, 2, 1, 1], gate_shown: [4, 2, 1, 1], provider_tapped: [2, 1, 1, 0], signed_in: [2, 1, 1, 0], name_set: [1, 1, 0, 0],
    battle_start: [2, 1, 1, 0], tutorial_done: [1, 1, 0, 0], wave_end: [1, 1, 0, 0], victory: [1, 1, 0, 0] },
    "the funnel: each step for new devices, returning players and in-app arrivals apart; staging and smoke visits left out");
  eq(s.funnel.map(x => x.step), ["page_load", "gate_shown", "provider_tapped", "signed_in", "name_set", "battle_start", "tutorial_done", "wave_end", "victory"], "in the funnel's order");
  const ret = s.retention.find(x => x.new === 4);
  ok(ret && ret.d1 === 1 && ret.d7 === 1, "day 1 and day 7 returns of the devices first seen that day (" + JSON.stringify(s.retention) + ")");
  eq(s.quits.map(x => [x.lv, x.diff, x.wave, x.n]), [["erebuni", 0, 3, 1]], "quits: a battle left and come back to in the same visit is not a quit");
  const fl = Object.fromEntries(s.fields.map(x => [x.lv + ":" + x.diff, x]));
  ok(fl["erebuni:1"] && fl["erebuni:1"].ended === 1 && fl["erebuni:1"].wins === 1 && Number(fl["erebuni:1"].lives_avg) === 17 && Number(fl["erebuni:1"].lives_share) === 0.85,
    "per battlefield: win rate and defenders kept (" + JSON.stringify(fl["erebuni:1"]) + ")");
  ok(fl["tushpa:1"] && fl["tushpa:1"].ended === 1 && fl["tushpa:1"].wins === 0 && Number(fl["tushpa:1"].defeat_wave_avg) === 4 && fl["tushpa:1"].quits === 0,
    "and where the defeats came");
  ok(fl["erebuni:0"] && fl["erebuni:0"].quits === 1 && fl["erebuni:0"].ended === 0, "and the quits");
  const dv = Object.fromEntries(s.devices.map(x => [x.dev + "/" + x.os, x.people]));
  ok(dv["phone/ios"] === 3 && dv["desktop/windows"] === 1 && dv["tablet/ios"] === 1, "people by kind of device (" + JSON.stringify(dv) + ")");
  ok(s.gate.some(x => x.event === "provider_tapped" && x.provider === "discord" && x.n === 1), "the gate card counts what was tapped");
  ok(s.gate.some(x => x.event === "gate_shown" && x.why === "inapp" && x.n === 1), "and the arrivals in another app's browser");
  ok(s.gate.every(x => typeof x.standalone === "boolean"), "each of its rows says whether it is the Home Screen app's");
  ok(s.gate.some(x => x.event === "signed_in" && x.standalone === true && x.n === 1) && s.gate.some(x => x.event === "provider_tapped" && x.provider === "google" && x.standalone === false),
    "a sign-in in the Home Screen app on a line of its own (1.6)");
  ok(s.rulesets.some(x => x.ruleset === "2" && x.published === true), "the rulesets card says which are published");
  ok(typeof s.events_mb === "number" && s.config && "ev_cap_hour" in s.config, "the stats say how full the events are and show every switch");
  ok(s.totals && s.totals.accounts >= 1, "totals");
  // P4 review 2: a privacy-page reader and the owner signing in on ?stats on a new device are no new players: the
  // funnel and the gate card read only the game's own visits; Totals and Devices still count every visit
  const P1 = "a1000000-0000-4000-8000-000000000006", S1 = "a1000000-0000-4000-8000-000000000007";
  await rpc(null, "hs_track", { p_ctx: ctx(P1, "st-p1-privacy"), p_events: [ev("page_load", 1, { progress: 0, page: "privacy" }), ev("privacy_open", 2, { from: "link" })] });
  await rpc(null, "hs_track", { p_ctx: ctx(S1, "st-s1-stats1"), p_events: [ev("page_load", 1, { progress: 0, page: "stats" }), ev("provider_tapped", 2, { provider: "google" })] });
  await rpc(U1, "hs_track", { p_ctx: ctx(S1, "st-s1-stats2"), p_events: [ev("page_load", 1, { progress: 0, page: "stats" }), ev("signed_in", 2, { provider: "google", page: "stats" })] });
  const sp = await rpc(U.AD, "hs_stats", { p_days: 30 });
  eq(Object.fromEntries(sp.funnel.map(x => [x.step, [x.n, x.new, x.returning, x.inapp]])), f, "visits to ?privacy and ?stats leave the funnel as it was");
  const gateRows = (st) => JSON.stringify(st.gate.map(x => [x.event, x.provider, x.why, x.standalone, x.n]).sort());
  eq(gateRows(sp), gateRows(s), "and the gate card (the owner's sign-in on ?stats is not a player's)");
  const dvp = Object.fromEntries(sp.devices.map(x => [x.dev + "/" + x.os, x.people]));
  eq(dvp["phone/ios"], 5, "Devices still count the two visitors of those pages");
  // a visit whose page_load is the game's page, said in words, is in the funnel as before
  const G1 = "a1000000-0000-4000-8000-000000000008";
  await rpc(null, "hs_track", { p_ctx: ctx(G1, "st-g1-game"), p_events: [ev("page_load", 1, { progress: 0, page: "game" }), ev("gate_shown", 2, { state: "signin" })] });
  const sg = await rpc(U.AD, "hs_stats", { p_days: 30, p_cards: ["funnel"] });
  eq([sg.funnel[0].n, sg.funnel[1].n], [5, 5], "a page_load with page \"game\" enters the funnel");
  await su("delete from highland.hs_events where sid = 'st-g1-game'");
  await su("delete from highland.hs_sessions where sid = 'st-g1-game'");
  // P4 review 7: Totals leave the staging page out (its events and its saves)
  await su("insert into highland.hs_saves (user_id, channel, data, bytes) values ($1, 'next', '{}', 2) on conflict do nothing", [U2]);
  const tot = (await rpc(U.AD, "hs_stats", { p_days: 30, p_cards: ["totals"] })).totals;
  const liveSaves = (await su("select count(*)::int n from highland.hs_saves where channel = 'live'"))[0].n;
  const ev2 = (await su(`select count(*) filter (where coalesce(s.channel, 'live') = 'live')::int live, count(*)::int alln from highland.hs_events e
    join highland.hs_sessions s on s.sid = e.sid where e.ts >= (highland._now() at time zone 'utc')::date - 30`))[0];
  ok(tot.saves === liveSaves && ev2.alln > ev2.live && tot.events === ev2.live,
    "Totals count the live page's saves and events only (" + JSON.stringify([tot.saves, liveSaves, tot.events, ev2]) + ")");
  await su("delete from highland.hs_saves where user_id = $1 and channel = 'next'", [U2]);
  const one = await rpc(U.AD, "hs_stats", { p_days: 30, p_cards: ["gate"] });
  ok(one.funnel.length === 0 && one.gate.length > 0, "one card can be asked for alone");
  // a stranger's events: markup where an id belongs, text where a number belongs
  const H = "a1000000-0000-4000-8000-0000000000ff";
  await rpc(null, "hs_track", { p_ctx: { aid: H, sid: "st-evil-0001", dev: "<b>x</b>", os: "<script>", vw: "wide", standalone: "maybe", ruleset: "<i>", channel: "live" },
    p_events: [{ n: "page_load", q: "first", t: "now", p: { progress: "lots" } },
      { n: "victory", q: 2, p: { lv: "<img src=x onerror=alert(1)>", diff: "x", lives: "many", lives_max: {}, mode: "<u>" } },
      { n: "gate_bypass", q: 3, p: { why: "<svg onload=alert(1)>" } }, { n: "provider_tapped", q: 4, p: { provider: "\"><script>" } },
      { n: "battle_quit", q: 5, p: { lv: "erebuni‮", diff: "1; drop table", wave: "1e9" } }] });
  const e = await err(rpc(U.AD, "hs_stats", { p_days: 30 }));
  ok(e === null, "with hostile events in the table the stats still answer (" + (e && e.msg) + ")");
  const s2 = await rpc(U.AD, "hs_stats", { p_days: 30 });
  ok(JSON.stringify(s2).indexOf("<") < 0, "and no stranger's markup reaches them");
  ok(JSON.stringify(s2).includes('"other"'), "it shows as \"other\"");
  ok(s2.funnel[0].n === 5, "the stranger counts once, as a device");
  await setClock("");
  await su("update highland.hs_config set value = '180' where key = 'ev_keep_days'");
});

group("purge", async () => {
  const P = "c1000000-0000-4000-8000-000000000001";
  await su(`insert into highland.hs_sessions (sid, aid, started_at, day) values ('old-0001-aaaa', $1, now() - interval '200 days', current_date - 200),
    ('old-0002-aaaa', $1, now() - interval '190 days', current_date - 190), ('new-0003-aaaa', $1, now() - interval '3 days', current_date - 3)`, [P]);
  await su(`insert into highland.hs_events (sid, seq, name) values ('old-0001-aaaa', 1, 'page_load'), ('new-0003-aaaa', 1, 'page_load')`);
  const run = await runBegin(U.D, "campaign", "erebuni", 1, "2");
  await su("update highland.hs_runs set started_at = now() - interval '31 days' where id = $1", [run.run_id]);
  const r = await rpc(U.AD, "hs_admin_purge_events", { p_days: 180 });
  ok(r.ok && r.sessions_removed === 2 && r.more === false, "the purge removes visits older than 180 days, and says there is no more");
  eq((await su("select count(*)::int n from highland.hs_events where sid like 'old-%'"))[0].n, 0, "with their events");
  eq((await su("select count(*)::int n from highland.hs_sessions where sid = 'new-0003-aaaa'"))[0].n, 1, "and keeps the recent ones");
  eq((await su("select count(*)::int n from highland.hs_runs where id = $1", [run.run_id]))[0].n, 0, "a run begun over 30 days ago and never finished goes too");
  ok((await su("select count(*)::int n from highland.hs_runs where finished_at is not null"))[0].n > 0, "finished runs stay");
  eq((await rpc(U.AD, "hs_admin_purge_events", { p_days: 1 })).sessions_removed >= 0, true, "a window under seven days is read as seven");
  ok((await su("select count(*)::int n from highland.hs_sessions where sid = 'new-0003-aaaa'"))[0].n === 1, "so a visit of three days ago stays");
});

// ------------------------------------------------------------------ tenants (RULINGS S9): who reaches whose rows
// Player A and player B (both with a profile), an outsider O whose account another app made (in the shared auth.users,
// by a phone's code: no identity the game's sign-in makes, no profile), a visitor, and the admin. Since migration 009
// an account of the game's email sign-up (an email identity) is the game's own: it may become a player, in a password
// session (E below).
const O = "00000000-0000-4000-8000-0000000000e1", O2 = "00000000-0000-4000-8000-0000000000e2";
group("tenants", async () => {
  await su("insert into auth.users (id, email) values ($1, 'outsider@example.com'), ($2, 'outsider2@example.com') on conflict do nothing", [O, O2]);
  await su("insert into auth.identities (provider, provider_id, user_id, email) values ('phone', $1::text, $1::uuid, 'outsider@example.com'), ('phone', $2::text, $2::uuid, 'outsider2@example.com') on conflict do nothing", [O, O2]);
  const pa = await rpc(U.A, "hs_profile_get", {}), pb = await rpc(U.B, "hs_profile_get", {});
  ok(!!pa.name && !!pb.name, "A and B are players (each has a name: " + pa.name + ", " + pb.name + ")");
  // A's save, B's save: each reads and writes his own only, whatever he sends
  await rpc(U.A, "hs_save_put", { p_expected: (await rpc(U.A, "hs_save_get", { p_channel: "next" })).version, p_data: { secret: "A-only" }, p_channel: "next" });
  const bs = await rpc(U.B, "hs_save_get", { p_channel: "next" });
  ok(!JSON.stringify(bs).includes("A-only"), "B's hs_save_get never answers A's save");
  const before = (await su("select version, data from highland.hs_saves where user_id = $1 and channel = 'next'", [U.A]))[0];
  await rpc(U.B, "hs_save_put", { p_expected: bs.version, p_data: { secret: "B wrote" }, p_channel: "next" });
  eq((await su("select version, data from highland.hs_saves where user_id = $1 and channel = 'next'", [U.A]))[0], before, "B's hs_save_put writes B's save, never A's");
  // there is no argument that names another player: every per-player function takes the caller from the token
  const args = await su(`select p.proname, coalesce(p.proargnames, '{}') as n from pg_proc p join pg_namespace s on s.oid = p.pronamespace
    where s.nspname = 'highland' and p.proname = any($1)`, [PLAYER_FNS]);
  eq(args.filter(r => r.n.some(a => /user|uid|player|account/.test(a))).map(r => r.proname), [], "no player's function takes a user id (the caller is auth.uid())");
  eq((await rpc(U.B, "hs_profile_get", {})).user_id, U.B, "hs_profile_get answers the caller's own profile");
  // B cannot finish A's battle, nor read it
  const aRun = (await su("select id from highland.hs_runs where user_id = $1 and finished_at is null limit 1", [U.A]))[0]
    || (await su("select id from highland.hs_runs where user_id = $1 limit 1", [U.A]))[0];
  ok(!!aRun, "A has a run");
  eq(await errMsg(rpc(U.B, "hs_score_submit", { p_run: aRun.id, p_stats: { won: true, lives: 1, waves: 10, sim_sec: 500, spent: 10, earned: 20 } })), "run_unknown",
    "B posting a result on A's run: run_unknown (as if it did not exist)");
  // the boards show names and numbers, never another player's id (an admin's rows carry ids, for moderation)
  const board = await rpc(U.B, "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_loadout: "std", p_ruleset: "2" });
  ok(board.rows.length > 0 && board.rows.every(r => !("uid" in r) && !("id" in r)), "a player's board rows carry no user id and no score id (" + board.rows.length + " rows)");
  ok(board.rows.filter(r => r.me).length <= 1, "and mark at most his own row as his");
  const aBoard = await rpc(U.AD, "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_loadout: "std", p_ruleset: "2" });
  ok(aBoard.rows.every(r => "uid" in r), "the admin's rows carry them");
  // the outsider: signed in, no profile. He gets exactly what a visitor gets
  const o = await rpc(O, "hs_profile_get", {});
  ok(o.name === null && o.admin === false && o.user_id === O, "the outsider reads a profile with no name");
  for (const fn of ["hs_save_get", "hs_save_put", "hs_run_begin", "hs_score_submit"]) {
    const e = await err(rpc(O, fn, SAMPLE[fn]));
    ok(e && e.msg === "no_profile" && e.code === "42501", "the outsider is refused " + fn + " with no_profile, 42501 (" + (e && e.msg) + ")");
  }
  for (const fn of ADMIN_FNS) {
    const e = await err(rpc(O, fn, SAMPLE[fn]));
    ok(e && e.msg === "not_admin" && e.code === "42501", "the outsider is refused " + fn + " with not_admin (" + (e && e.msg) + ")");
  }
  for (const fn of ADMIN_FNS) {
    const e = await err(rpc(U.B, fn, SAMPLE[fn]));
    ok(e && e.msg === "not_admin", "player B is refused " + fn + " (" + (e && e.msg) + ")");
  }
  for (const fn of PLAYER_FNS.concat(ADMIN_FNS)) ok(/permission denied for function/.test(await errMsg(rpc(null, fn, SAMPLE[fn]))), "the visitor is refused " + fn);
  // the outsider cannot make himself a player by calling the name card's function by hand: his account never signed
  // in with Google, Facebook or Discord, nor signed up by the game's email form
  const e1 = await err(rpc(O, "hs_profile_set_name", { p_name: "Sneaky Outsider" }));
  ok(e1 && e1.msg === "not_game_account" && e1.code === "42501", "the outsider's hs_profile_set_name is refused: not_game_account (" + (e1 && e1.msg) + ")");
  eq((await su("select count(*)::int n from highland.hs_profiles where user_id = $1", [O]))[0].n, 0, "and no profile was made");
  // what the open functions answer him is what they answer a visitor
  const strip = (x) => JSON.parse(JSON.stringify(x, (k, v) => (k === "now" || k === "ends_in" ? undefined : v)));
  eq(strip(await rpc(O, "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_loadout: "std", p_ruleset: "2" })),
    strip(await rpc(null, "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_loadout: "std", p_ruleset: "2" })), "hs_board: the outsider's answer is the visitor's");
  eq(strip(await rpc(O, "hs_daily_status", { p_ruleset: "2" })), strip(await rpc(null, "hs_daily_status", { p_ruleset: "2" })), "hs_daily_status: the same");
  eq(strip(await rpc(O, "hs_config", {})), strip(await rpc(null, "hs_config", {})), "hs_config: the same");
  // his events go on the visitors' limits (the per-device 900 an hour), not on a player's own 1,500
  await su("delete from highland.hs_rate where bucket like 'ev:%' or bucket like 'evu:%' or bucket like 'evanon:%'");
  const OD = "e2000000-0000-4000-8000-000000000001";
  await rpc(O, "hs_track", { p_ctx: { aid: OD, sid: "outs-0001-aaaa" }, p_events: [{ n: "page_load", q: 1 }] });
  eq((await su("select bucket from highland.hs_rate where key = $1 or key = $2 order by 1", [O, OD])).map(r => r.bucket.split(":")[0]), ["ev"],
    "the outsider's events are counted on his device's visitor limit, never on a player's");
  eq((await su("select uid::text from highland.hs_sessions where sid = 'outs-0001-aaaa'"))[0].uid, O, "(his visit still names the account, for the funnel's sign-in step)");
  // an outsider whose account later signs in with Google (GoTrue links it by the verified email) may join
  await su("insert into auth.identities (provider, provider_id, user_id, email) values ('google', 'g-o2', $1, 'outsider2@example.com')", [O2]);
  eq((await rpc(O2, "hs_profile_set_name", { p_name: "Linked Later" })).ok, true, "an account that also signed in with Google may become a player");
  eq((await rpc(O2, "hs_save_get", {})).version, 0, "and is one");
  await rpc(O2, "hs_delete_account", {});
  // (migration 009) A's own account in a password session: the game's email sign-in, so it reaches A's rows as A's
  // provider session does (the cost the owner accepted: whoever holds the password of an account holds the account)
  const PW = U.A + ":password";
  eq((await rpc(PW, "hs_save_get", { p_channel: "next" })).version, (await rpc(U.A, "hs_save_get", { p_channel: "next" })).version, "A's account in a password session reads A's save");
  eq((await rpc(PW, "hs_profile_get", {})).name, pa.name, "and A's profile");
  const bpw = await rpc(PW, "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_loadout: "std", p_ruleset: "2" });
  eq(JSON.stringify(bpw.me), JSON.stringify((await rpc(U.A, "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_loadout: "std", p_ruleset: "2" })).me), "and the boards mark A's row as the session's");
  // a one-time code or a magic link is no session of the game's: the game sends no mail
  const OTP = U.A + ":otp";
  for (const fn of ["hs_save_get", "hs_save_put", "hs_run_begin", "hs_score_submit"]) {
    const e = await err(rpc(OTP, fn, SAMPLE[fn]));
    ok(e && e.msg === "not_game_session" && e.code === "42501", "A's account in a one-time code's session is refused " + fn + " (" + (e && e.msg) + ")");
  }
  const e2 = await err(rpc(OTP, "hs_profile_set_name", { p_name: "Renamed By Otp" }));
  ok(e2 && e2.msg === "not_game_session", "and cannot rename A (" + (e2 && e2.msg) + ")");
  // the admin's own functions keep asking for a provider's session
  const e3 = await err(rpc(U.AD + ":password", "hs_stats", { p_days: 7 }));
  ok(e3 && e3.msg === "not_admin", "the admin's account in a password session is no admin (" + (e3 && e3.msg) + ")");
  eq((await rpc(U.AD + ":password", "hs_profile_get", {})).admin, false, "and its profile says so");
  const apw = await rpc(U.AD + ":password", "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_loadout: "std", p_ruleset: "2" });
  ok(apw.rows.length > 0 && apw.rows.every(r => !("uid" in r)), "and the admin's account in a password session sees no player ids on a board");
  // an account of the game's email sign-up (an email identity, a password session): chooses a name, is a player, saves,
  // begins a run, and deletes his account
  const E = "00000000-0000-4000-8000-0000000000e3", EP = E + ":password";
  await su("insert into auth.users (id, email, email_confirmed_at) values ($1, 'email-player@example.com', now()) on conflict do nothing", [E]);
  await su("insert into auth.identities (provider, provider_id, user_id, email) values ('email', $1::text, $1::uuid, 'email-player@example.com') on conflict do nothing", [E]);
  eq((await rpc(EP, "hs_profile_set_name", { p_name: "Mail Player" })).ok, true, "an email account in a password session chooses a name");
  eq((await rpc(EP, "hs_profile_get", {})).name, "Mail Player", "and is a player");
  const ev = (await rpc(EP, "hs_save_get", {})).version;
  ok((await rpc(EP, "hs_save_put", { p_expected: ev, p_data: { v: 1, keys: {} } })).version > ev, "and saves");
  ok(!!(await rpc(EP, "hs_run_begin", SAMPLE.hs_run_begin)).run_id, "and begins a ranked battle");
  ok(/not_game_session/.test(await errMsg(rpc(E + ":otp", "hs_save_get", {}))), "but not in a one-time code's session");
  const eNo = await err(rpc(E, "hs_stats", { p_days: 7 }));
  ok(eNo && eNo.msg === "not_admin", "and is no admin (" + (eNo && eNo.msg) + ")");
  eq((await rpc(EP, "hs_delete_account", {})).ok, true, "and deletes his own account in a password session");
  eq((await su("select count(*)::int n from highland.hs_profiles where user_id = $1", [E]))[0].n, 0, "his profile is gone");
});

// A grant given by mistake (say "grant select on highland.hs_saves to authenticated" typed in the SQL editor): the
// policies still give a player his own rows only, and nothing of the shared tables, and no write.
group("mistaken_grant", async () => {
  const OWN = { hs_profiles: "user_id", hs_saves: "user_id", hs_runs: "user_id", hs_sessions: "uid", hs_admins: "user_id", hs_superadmins: "user_id" };
  await su("insert into highland.hs_admins (user_id, note) values ($1, 'test') on conflict do nothing", [U.B]);
  for (const t of TABLES.concat(["schema_migrations"])) {
    const total = (await su("select count(*)::int n from highland." + t))[0].n;
    await su("grant usage on schema highland to service_role; grant select, insert, update, delete on highland." + t + " to authenticated, anon");
    try {
      const rows = await as(U.B, "select * from highland." + t);
      if (OWN[t]) {
        const mine = (await su("select count(*)::int n from highland." + t + " where " + OWN[t] + " = $1", [U.B]))[0].n;
        ok(rows.length === mine && rows.every(r => r[OWN[t]] === U.B), t + ": with a mistaken grant, player B reads his own " + mine + " of its " + total + " rows, no one else's");
      } else {
        ok(rows.length === 0, t + ": with a mistaken grant, player B reads none of its " + total + " rows (" + rows.length + ")");
      }
      eq((await as(null, "select * from highland." + t)).length, 0, t + ": and a visitor none");
      const up = await as(U.B, "with u as (update highland." + t + " set " + firstColumn[t] + " = " + firstColumn[t] + " where true returning 1) select count(*)::int n from u");
      eq(up[0].n, 0, t + ": an update through the mistaken grant changes no row");
      const del = await as(U.B, "with d as (delete from highland." + t + " where true returning 1) select count(*)::int n from d");
      eq(del[0].n, 0, t + ": a delete through it removes no row");
      eq((await su("select count(*)::int n from highland." + t))[0].n, total, t + ": every row is still there");
    } finally {
      await su("revoke all on highland." + t + " from authenticated, anon; revoke usage on schema highland from service_role");
    }
  }
  // an insert of a forged row is refused by the policies
  await su("grant insert on highland.hs_saves, highland.hs_admins to authenticated");
  try {
    ok(/row-level security/.test(await errMsg(as(U.B, "insert into highland.hs_saves (user_id, channel, data, bytes) values ($1, 'live', '{}', 2)", [U.A]))),
      "a forged save for A, inserted by B through a mistaken grant: refused by row level security");
    ok(/row-level security/.test(await errMsg(as(U.B, "insert into highland.hs_admins (user_id) values ($1)", [U.B]))), "B making himself an admin through one: refused");
  } finally { await su("revoke all on highland.hs_saves, highland.hs_admins from authenticated"); }
  await su("delete from highland.hs_admins where user_id = $1", [U.B]);
  // service_role bypasses row level security on Supabase (as here): for it the missing grants are the only wall
  ok((await su("select rolbypassrls from pg_roles where rolname = 'service_role'"))[0].rolbypassrls === true,
    "(service_role bypasses row level security: it is granted nothing, and the game never uses its key)");
});

// The shared server loads pg-safeupdate for the API's sessions. Where its stand-in is built (safeupdate/build.sh)
// the tests' API sessions load it too, and every function runs under it.
group("safeupdate", async (ctx) => {
  if (!ctx.safeupdate) { ok(true, "(pg-safeupdate's stand-in is not built here: the static check in the migrations suite stands for it)"); return; }
  eq((await as(U.B, "select current_setting('safeupdate.enabled', true) as v"))[0].v, "on", "the API's sessions run with pg-safeupdate loaded");
  ok(/DELETE requires a WHERE clause/.test(await errMsg(as(U.B, "create temp table t_su (a int); delete from t_su"))), "it refuses a DELETE without a WHERE");
  ok(/UPDATE requires a WHERE clause/.test(await errMsg(as(U.B, "create temp table t_su2 (a int); update t_su2 set a = 1"))), "and an UPDATE");
});

group("readonly", async () => {
  // PostgREST runs a function marked stable in a read-only transaction: each of the six must do without writing
  ok((await err(rpc(null, "hs_config", {}))) === null, "hs_config runs read-only for a visitor");
  ok((await err(rpc(null, "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_loadout: "std", p_ruleset: "2" }))) === null, "hs_board read-only");
  ok((await err(rpc(null, "hs_daily_status", { p_ruleset: "2" }))) === null, "hs_daily_status read-only");
  ok((await err(rpc(U.B, "hs_profile_get", {}))) === null && (await err(rpc(U.B, "hs_save_get", {}))) === null, "a player's reads run read-only");
  ok((await err(rpc(U.AD, "hs_stats", { p_days: 7 }))) === null, "the stats run read-only");
  // and a function that writes fails in a read-only transaction, so the check above means something
  const e = await err(as(null, "select highland.hs_track($1::jsonb, '[{\"n\":\"page_load\"}]'::jsonb)", [JSON.stringify({ aid: "d1000000-0000-4000-8000-000000000001", sid: "ro-0001-aaaa" })], { readOnly: true }));
  ok(e && e.code === "25006", "hs_track (which writes) fails in a read-only transaction (" + (e && e.code) + ")");
});

// The superadmin and the Players view (P10, migration 006). The owner's grant, run as postgres; who may read the
// view (a superadmin in a game session, nobody else); what it shows (players only, never another app's accounts:
// their email, names, play time, progress and devices), its sort, search and pages, done on the server; a forged
// save's summary cleaned; one audit row a read, never holding a search's words; the revoke; and "Delete my account".
// Every address here is a made-up one on example.com.
group("superadmin", async (ctx) => {
  const SA = "5a000000-0000-4000-8000-0000000005a0", P1 = "5a000000-0000-4000-8000-0000000005a1", P2 = "5a000000-0000-4000-8000-0000000005a2",
    OUT = "5a000000-0000-4000-8000-0000000005a3", NOID = "5a000000-0000-4000-8000-0000000005a4";
  await su(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'super-owner@example.com', '{}'), ($2, 'Player.One@Example.com', '{"full_name": "Meta Name"}'),
    ($3, 'player-two@example.com', '{"name": "Meta Two"}'), ($4, 'outsider-app@example.com', '{"full_name": "Other App Person"}'), ($5, 'nobody-here@example.com', '{}')`, [SA, P1, P2, OUT, NOID]);
  await su(`insert into auth.identities (provider, provider_id, user_id, email, identity_data) values
    ('google', 'g-sa', $1::uuid, 'super-owner@example.com', '{"full_name": "Owner Person"}'),
    ('discord', 'd-p1', $2::uuid, 'Player.One@Example.com', '{"full_name": "Discord One", "name": "p1user"}'),
    ('facebook', 'f-p2', $3::uuid, 'player-two@example.com', '{}'),
    ('email', $4::text, $4::uuid, 'outsider-app@example.com', '{}')`, [SA, P1, P2, OUT]);
  for (const [who, n] of [[SA, "Owner Seat"], [P1, "Vartan One"], [P2, "Shushan Two"]]) eq((await rpc(who, "hs_profile_set_name", { p_name: n })).ok, true, "a player named " + n);
  // P1's progress, as the page sums it into his save; P2's save carries a forged summary
  await rpc(P1, "hs_save_put", { p_expected: 0, p_data: { v: 1, keys: {}, sum: { v: 1, won: [3, 2, 1], held: 4, stars: 9, far: "avarayr", farN: 3, heroes: { kingdoms: 3, faith: 1 }, council: { bows: 2, walls: 0 } } } });
  await rpc(P2, "hs_save_put", { p_expected: 0, p_data: { v: 1, keys: {}, sum: { won: ["<b>", -1, 1e12], held: "x", stars: "x", far: "<script>alert(1)</script>", farN: 2.5, heroes: { "<x>": 3, ok: 99, fine: 2 }, council: "no" } } });
  // P1's visits: on a phone (a victory and a defeat, the page hidden after 1,500 s), on a desktop (a battle left), one
  // on the staging page, and one before he signed in (it names no account, so it is not his here)
  const D1 = "5d000000-0000-4000-8000-000000000001", D2 = "5d000000-0000-4000-8000-000000000002";
  const ev = (n, q, p) => ({ n, q, p: p || {} });
  await rpc(null, "hs_track", { p_ctx: { aid: D1, sid: "sa-p1-pre", dev: "phone", os: "ios", browser: "safari" }, p_events: [ev("page_load", 1), ev("page_hide", 2, { sec: 999 })] });
  await rpc(P1, "hs_track", { p_ctx: { aid: D1, sid: "sa-p1-v1", dev: "phone", os: "ios", browser: "safari", standalone: true, channel: "live" }, p_events: [ev("page_load", 1),
    ev("victory", 2, { lv: "erebuni", diff: 1, mode: "campaign", lives: 17, lives_max: 20, waves: 10, stars: 3, sec: 600 }),
    ev("defeat", 3, { lv: "tushpa", diff: 2, mode: "campaign", wave: 4, waves: 12, lives: 0, sec: 300 }), ev("page_hide", 4, { sec: 1500 }), ev("page_hide", 5, { sec: 1400 })] });
  await rpc(P1, "hs_track", { p_ctx: { aid: D2, sid: "sa-p1-v2", dev: "desktop", os: "windows", browser: "chrome", channel: "live" }, p_events: [ev("page_load", 1),
    ev("battle_quit", 2, { lv: "dvin", diff: 1, mode: "campaign", wave: 2, how: "left" })] });
  await rpc(P1, "hs_track", { p_ctx: { aid: D2, sid: "sa-p1-next", dev: "desktop", os: "windows", browser: "chrome", channel: "next" }, p_events: [ev("page_load", 1),
    ev("victory", 2, { lv: "erebuni", diff: 0, sec: 100 }), ev("page_hide", 3, { sec: 200 })] });
  await rpc(P2, "hs_track", { p_ctx: { aid: "5d000000-0000-4000-8000-000000000003", sid: "sa-p2-v1", dev: "tablet", os: "ios", browser: "safari" },
    p_events: [ev("page_load", 1), ev("victory", 2, { sec: "lots" }), ev("page_hide", 3, { sec: 99999999 })] });
  // a visit of a build that says how long the page was in view ("vis"): that is counted, not the time since it loaded
  await rpc(P2, "hs_track", { p_ctx: { aid: "5d000000-0000-4000-8000-000000000003", sid: "sa-p2-v2", dev: "tablet", os: "ios", browser: "safari" },
    p_events: [ev("page_load", 1), ev("page_hide", 2, { sec: 5000, vis: 600 }), ev("page_hide", 3, { sec: 9000, vis: 700 })] });
  const pgc = await ctx.db.client(ctx.name, "postgres");
  const owner = async (sql, params) => (await pgc.query(sql, params)).rows;
  const ownerErr = (sql, params) => err(pgc.query(sql, params));
  const audit = async () => (await su("select count(*)::int n from highland.hs_super_audit"))[0].n;
  try {
    // the owner's command: refused through the API to everyone, even with a grant given by mistake
    for (const fn of OWNER_FNS) {
      for (const who of [null, P1, SA, U.AD]) ok(/permission denied for function/.test(await errMsg(rpc(who, fn, { p_email: "super-owner@example.com" }))),
        (who ? "an account" : "a visitor") + " is refused " + fn + " through the API");
      ok(/permission denied for (schema highland|function)/.test(await errMsg(as("service_role", "select highland." + fn + "('super-owner@example.com')"))), "service_role is refused " + fn);
      await su("grant execute on function highland." + fn + "(text) to authenticated");
      try {
        const e = await err(rpc(SA, fn, { p_email: "super-owner@example.com" }));
        ok(e && e.msg === "owner_only" && e.code === "42501", "with a mistaken grant, " + fn + " still refuses a session that came through the API: owner_only (" + (e && e.msg) + ")");
      } finally { await su("revoke execute on function highland." + fn + "(text) from authenticated"); }
    }
    eq((await su("select count(*)::int n from highland.hs_superadmins"))[0].n, 0, "nobody became a superadmin through the API");
    // refused to everyone before the grant: a player, the outsider, the admin who is not super, the visitor, service_role
    const a0 = await audit();
    for (const fn of SUPER_FNS) {
      for (const [who, label] of [[P1, "a player"], [OUT, "the outsider"], [U.AD, "an admin who is not super"], [SA, "the future superadmin, before the grant"]]) {
        const e = await err(rpc(who, fn, fn === "hs_super_player" ? { p_user: P1 } : {}));
        ok(e && e.msg === "not_superadmin" && e.code === "42501", label + " is refused " + fn + ": not_superadmin (" + (e && e.msg) + ")");
      }
      ok(/permission denied for function/.test(await errMsg(rpc(null, fn, fn === "hs_super_player" ? { p_user: P1 } : {}))), "a visitor is refused " + fn);
      ok(/permission denied for (schema highland|function)/.test(await errMsg(as("service_role", "select highland." + fn + "(" + (fn === "hs_super_player" ? "'" + P1 + "'::uuid" : "") + ")"))), "service_role is refused " + fn);
    }
    eq(await audit(), a0, "a refused call leaves no audit row");
    // the grant, as postgres
    const bad = await ownerErr("select highland.hs_grant_superadmin_by_email($1)", ["nobody-at-all@example.com"]);
    ok(bad && bad.msg === "no_account", "the grant for an address no account has: no_account (" + (bad && bad.msg) + ")");
    const out = await ownerErr("select highland.hs_grant_superadmin_by_email($1)", ["outsider-app@example.com"]);
    ok(out && out.msg === "not_game_account", "for another app's account (email only): not_game_account (" + (out && out.msg) + ")");
    ok((await ownerErr("select highland.hs_grant_superadmin_by_email($1)", ["not an address"])).msg === "email_invalid", "for words that are no address: email_invalid");
    const g = (await owner("select highland.hs_grant_superadmin_by_email($1) as r", ["  Super-Owner@EXAMPLE.com "]))[0].r;
    ok(g.includes(SA) && !g.includes("@") && /Owner Seat/.test(g), "the grant, as postgres, case and spaces aside: it names the account by id, never by address (" + g + ")");
    eq((await su("select note from highland.hs_admins where user_id = $1", [SA])).map(r => r.note), ["given with superadmin"], "and makes the account an admin too (the stats page's other cards)");
    eq((await owner("select highland.hs_grant_superadmin_by_email($1) as r", ["super-owner@example.com"])).length, 1, "a second grant changes nothing");
    eq((await su("select count(*)::int n from highland.hs_superadmins where user_id = $1", [SA]))[0].n, 1, "(one row)");
    eq((await rpc(SA, "hs_profile_get", {})).super, true, "hs_profile_get tells the superadmin he is one");
    eq([(await rpc(P1, "hs_profile_get", {})).super, (await rpc(U.AD, "hs_profile_get", {})).super, (await rpc(OUT, "hs_profile_get", {})).super], [false, false, false],
      "and a player, the admin and the outsider that they are not");
    // P10 review 2: in a password session the stats page must not be told of a tab it will be refused (it looped)
    eq((await rpc(SA + ":password", "hs_profile_get", {})).super, false, "hs_profile_get, for the superadmin's account in a password session: not super there");
    // still refused to all the others, and to the superadmin's own account in a password session
    for (const [who, label] of [[P1, "a player"], [OUT, "the outsider"], [U.AD, "an admin who is not super"], [SA + ":password", "the superadmin's account signed in by password"]]) {
      const e = await err(rpc(who, "hs_super_players", {}));
      ok(e && e.msg === "not_superadmin", label + " is still refused the Players list (" + (e && e.msg) + ")");
    }
    // the list
    const a1 = await audit();
    const all = await rpc(SA, "hs_super_players", { p_limit: 100 });
    const players = (await su("select count(*)::int n from highland.hs_profiles"))[0].n;
    eq(all.total, players, "the list counts every player and nobody else (" + players + " profiles)");
    ok(all.rows.length === Math.min(players, 100) && all.rows.every(r => r.name), "every row is a player with a game name");
    ok(!all.rows.some(r => r.id === OUT || r.id === NOID), "another app's account (the outsider) and an account with no profile are not in it");
    ok(!JSON.stringify(all).includes("outsider-app@example.com") && !JSON.stringify(all).includes("nobody-here@example.com") && !JSON.stringify(all).includes("Other App Person"),
      "nor their email or name, anywhere in the answer");
    const r1 = all.rows.find(r => r.id === P1);
    ok(!!r1, "P1 is in it");
    eq([r1.name, r1.email, r1.display_name, r1.providers], ["Vartan One", "Player.One@Example.com", "Discord One", "discord"], "his game name, email, the provider's display name and the provider");
    eq([r1.visits, r1.page_sec, r1.battles, r1.battle_sec], [2, 1500, 2, 900],
      "his signed-in live visits (2), time on the page (the visit's page_hide, 1,500 s, and a visit without one: its span), battles ended (2) and their battle clock (600 + 300)");
    eq([r1.won, r1.held, r1.stars, r1.far, r1.far_n, r1.heroes, r1.council], [[3, 2, 1], 4, 9, "avarayr", 3, { faith: 1, kingdoms: 3 }, { bows: 2, walls: 0 }],
      "his battlefields won per difficulty, battlefields held (some won before star records), stars, furthest battlefield, hero levels and Council tiers, from his save's summary");
    eq([r1.device_n, r1.devices.map(d => d.dev + "/" + d.os + "/" + d.browser + "/" + d.standalone).sort()], [2, ["desktop/windows/chrome/false", "phone/ios/safari/true"]], "his two devices");
    ok(!!r1.first && !!r1.last && Date.parse(r1.last) >= Date.parse(r1.first), "first and last seen");
    const r2 = all.rows.find(r => r.id === P2);
    eq([r2.won, r2.held, r2.stars, r2.far, r2.far_n, r2.heroes, r2.council, r2.display_name], [[null, null, null], null, null, "other", null, { fine: 2 }, null, "Meta Two"],
      "a forged summary is read as nothing, a tag or the word other; the provider's name falls back on the account's metadata");
    eq([r2.page_sec, r2.battle_sec], [43200 + 700, 0],
      "a visit's time is held to 12 hours, a visit that says how long it was in view counts that (700 s, not 9,000), and a battle's sec that is no number adds nothing");
    const row = (await su("select who::text, what, player, args from highland.hs_super_audit order by id desc limit 1"))[0];
    eq([row.who, row.what, row.player, Object.keys(row.args).sort().map(k => k + "=" + row.args[k])], [SA, "players", null,
      ["channel=live", "desc=true", "limit=100", "offset=0", "searched=false", "shown=" + all.rows.length, "sort=last"]], "one audit row for the read: who, what, the page");
    eq(await audit(), a1 + 1, "exactly one");
    // search: the game name, the provider's name, the email (case aside)
    const find = async (q) => (await rpc(SA, "hs_super_players", { p_q: q, p_limit: 100 })).rows.map(r => r.id);
    eq(await find("PLAYER.one"), [P1], "a search by email");
    eq(await find("discord one"), [P1], "by the provider's display name");
    eq(await find("shushan"), [P2], "by the game name");
    eq(await find("outsider"), [], "another app's account is found by nothing");
    eq(await find("%"), [], "a search is words, not a pattern");
    const last = (await su("select args from highland.hs_super_audit order by id desc limit 1"))[0].args;
    ok(last.searched === true && !JSON.stringify(await su("select args from highland.hs_super_audit")).match(/shushan|player\.one|discord one|outsider/i),
      "the audit says a search was made, and never keeps its words");
    // sorting and pages, on the server
    const byName = await rpc(SA, "hs_super_players", { p_sort: "name", p_desc: false, p_limit: 100 });
    const names = byName.rows.map(r => r.name.toLowerCase());
    eq(names, names.slice().sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)), "sorted by name, A to Z");
    const byBattle = (await rpc(SA, "hs_super_players", { p_sort: "battle", p_limit: 100 })).rows.map(r => r.battle_sec);
    ok(byBattle.every((v, i) => i === 0 || byBattle[i - 1] >= v) && byBattle[0] === Math.max(...all.rows.map(r => r.battle_sec)), "sorted by battle clock, the most first (" + byBattle.join(", ") + ")");
    const byStars = (await rpc(SA, "hs_super_players", { p_sort: "stars", p_desc: false, p_limit: 100 })).rows.map(r => r.stars);
    ok(byStars[0] === 9 && byStars.slice(1).every(v => v === null), "by stars, fewest first, a player with no summary last (" + byStars.join(", ") + ")");
    eq((await rpc(SA, "hs_super_players", { p_sort: "bogus", p_limit: 1 })).sort, "last", "an unknown sort is the last seen");
    const pg1 = await rpc(SA, "hs_super_players", { p_sort: "name", p_desc: false, p_limit: 2, p_offset: 0 });
    const pg2 = await rpc(SA, "hs_super_players", { p_sort: "name", p_desc: false, p_limit: 2, p_offset: 2 });
    eq(pg1.rows.concat(pg2.rows).map(r => r.id), byName.rows.slice(0, 4).map(r => r.id), "two pages of two are the list's first four, in order");
    eq([pg1.total, pg2.total, pg1.limit, pg2.offset], [players, players, 2, 2], "each page knows the whole count");
    eq((await rpc(SA, "hs_super_players", { p_limit: 1000 })).limit, 100, "at most 100 a page");
    // the staging channel
    const nx = (await rpc(SA, "hs_super_players", { p_channel: "next", p_limit: 100 })).rows.find(r => r.id === P1);
    eq([nx.visits, nx.battle_sec, nx.page_sec, nx.won], [1, 100, 200, [null, null, null]], "on the staging channel: its visits and battles, and its own save (none)");
    eq(await errMsg(rpc(SA, "hs_super_players", { p_channel: "other" })), "channel_unknown", "a channel that is not live or next");
    // a player's page
    const a2 = await audit();
    const pp = await rpc(SA, "hs_super_player", { p_user: P1 });
    eq([pp.player.email, pp.player.name, pp.player.battle_sec], ["Player.One@Example.com", "Vartan One", 900], "a player's page: the list's row");
    eq(pp.battles.map(b => b.end + ":" + b.lv).sort(), ["battle_quit:dvin", "defeat:tushpa", "victory:erebuni"], "his battles: won, lost, and left");
    eq(pp.visits.length, 2, "his recent live visits");
    ok(pp.save && pp.save.version === 1 && pp.runs.length === 0, "his save's place, and his ranked runs (none yet)");
    eq((await su("select who::text, what, player::text, args from highland.hs_super_audit order by id desc limit 1"))[0], { who: SA, what: "player", player: P1, args: { channel: "live" } },
      "one audit row: who looked at which player");
    for (const [u, label] of [[OUT, "another app's account"], [NOID, "an account with no profile"], ["5a000000-0000-4000-8000-0000000005ff", "nobody"]]) {
      const x = await rpc(SA, "hs_super_player", { p_user: u });
      ok(x.player === null && !JSON.stringify(x).includes("@"), "the page of " + label + ": nothing (" + JSON.stringify(x).slice(0, 60) + ")");
    }
    eq(await audit(), a2 + 4, "each look audited, the empty ones too");
    // other roles' answers carry no email: the open functions, a player's own, the admin's stats
    const seen = JSON.stringify([await rpc(P1, "hs_profile_get", {}), await rpc(U.AD, "hs_stats", { p_days: 30 }), await rpc(P1, "hs_save_get", {}),
      await rpc(null, "hs_config", {}), await rpc(U.AD, "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_loadout: "std", p_ruleset: "2" })]);
    ok(!/@example\.com/i.test(seen) && !/Discord One/.test(seen), "no other function's answer, the admin's stats among them, holds an email or a provider's name");
    ok(!/@/.test(JSON.stringify(await su("select args from highland.hs_super_audit"))), "and the audit holds no address");
    // the revoke
    const rv = (await owner("select highland.hs_revoke_superadmin_by_email($1) as r", ["super-owner@example.com"]))[0].r;
    ok(rv.includes(SA) && !rv.includes("@"), "the revoke, as postgres (" + rv + ")");
    eq([(await su("select count(*)::int n from highland.hs_superadmins where user_id = $1", [SA]))[0].n, (await su("select count(*)::int n from highland.hs_admins where user_id = $1", [SA]))[0].n,
      (await su("select count(*)::int n from highland.hs_admins where user_id = $1", [U.AD]))[0].n], [0, 0, 1], "takes the superadmin and the admin row given with it, and no other admin");
    eq((await err(rpc(SA, "hs_super_players", {}))).msg, "not_superadmin", "and he is refused again");
    eq((await su("select what from highland.hs_super_audit where who is null order by id")).map(r => r.what), ["grant", "grant", "revoke"], "the grants and the revoke are in the audit");
    // "Delete my account": the superadmin's row goes, and the audit names him and his players no more
    await owner("select highland.hs_grant_superadmin_by_email($1)", ["super-owner@example.com"]);
    await rpc(SA, "hs_super_player", { p_user: P2 });
    const aBefore = await audit();
    eq((await rpc(P1, "hs_delete_account", {})).ok, true, "P1 deletes his account");
    eq((await su("select count(*)::int n from highland.hs_super_audit where player = $1", [P1]))[0].n, 0, "the audit rows about him name him no more");
    ok(await audit() === aBefore && (await su("select count(*)::int n from highland.hs_super_audit where what = 'player' and player is null"))[0].n >= 1, "(they stay, naming nobody)");
    eq((await rpc(SA, "hs_delete_account", {})).ok, true, "the superadmin deletes his own account");
    eq([(await su("select count(*)::int n from highland.hs_superadmins"))[0].n, (await su("select count(*)::int n from highland.hs_super_audit where who = $1", [SA]))[0].n], [0, 0],
      "his superadmin row is gone, and the audit names him no more");
    eq((await su("select count(*)::int n from auth.users where id = any($1)", [[SA, P1]]))[0].n, 2, "their sign-in accounts stay (S10)");
  } finally { await pgc.end(); }
});

// P10 review 1: the Players view stays quick with thousands of players. 3,000 players with 10 visits of 20 events
// each (600,000 events, and as many again from visitors) took the first build about 10 s for the list, growing with
// the players times their visits, and timed out at 4,000. Read once and grouped, the list must come in a few
// seconds and a player's page well under one (both under the test machine's other load). The rows are removed after.
group("superadmin_size", async (ctx) => {
  const NP = 3000, NV = 10, NE = 20, SA = "5b000000-0000-4000-8000-0000000005b0";
  const pgc = await ctx.db.client(ctx.name, "postgres");
  const clean = async () => {
    await su("delete from highland.hs_events where sid like 'sz-%'");
    await su("delete from highland.hs_sessions where sid like 'sz-%'");
    await su("delete from highland.hs_saves where user_id in (select id from auth.users where email like 'size-%@example.com')");
    await su("delete from highland.hs_superadmins where user_id = $1", [SA]);
    await su("delete from highland.hs_admins where user_id = $1", [SA]);
    await su("delete from highland.hs_super_audit where who = $1 or player = $1", [SA]);
    await su("delete from highland.hs_profiles where user_id in (select id from auth.users where email like 'size-%@example.com')");
    await su("delete from auth.identities where user_id in (select id from auth.users where email like 'size-%@example.com')");
    await su("delete from auth.users where email like 'size-%@example.com'");
  };
  try {
    await su("insert into auth.users (id, email, raw_user_meta_data) values ($1, 'size-owner@example.com', '{}')", [SA]);
    await su("insert into auth.identities (provider, provider_id, user_id, email, identity_data) values ('google', 'sz-g-sa', $1::uuid, 'size-owner@example.com', '{}')", [SA]);
    await su("insert into highland.hs_profiles (user_id, name, name_key) values ($1, 'Size Owner', 'sizeowner')", [SA]);
    await su(`insert into auth.users (id, email, raw_user_meta_data) select md5('sz-u' || g)::uuid, 'size-' || g || '@example.com', '{}' from generate_series(1, $1) g`, [NP]);
    await su(`insert into auth.identities (provider, provider_id, user_id, email, identity_data) select 'google', 'sz-g' || g, md5('sz-u' || g)::uuid, 'size-' || g || '@example.com',
      jsonb_build_object('full_name', 'Size Person ' || g) from generate_series(1, $1) g`, [NP]);
    await su(`insert into highland.hs_profiles (user_id, name, name_key) select md5('sz-u' || g)::uuid, 'Size ' || g, 'size' || g from generate_series(1, $1) g`, [NP]);
    await su(`insert into highland.hs_saves (user_id, channel, data, bytes) select md5('sz-u' || g)::uuid, 'live',
      jsonb_build_object('v', 1, 'sum', jsonb_build_object('won', jsonb_build_array(g % 17, 1, 0), 'stars', g % 68, 'far', 'dvin', 'farN', g % 17)), 100 from generate_series(1, $1) g`, [NP]);
    await su(`insert into highland.hs_sessions (sid, aid, uid, started_at, channel, dev_class, os, browser) select 'sz-' || g || '-' || v, md5('sz-a' || g)::uuid, md5('sz-u' || g)::uuid,
      now() - (v || ' hours')::interval, 'live', 'phone', 'ios', 'safari' from generate_series(1, $1) g, generate_series(1, $2) v`, [NP, NV]);
    await su(`insert into highland.hs_sessions (sid, aid, uid, started_at, channel) select 'sz-anon-' || g, md5('sz-x' || g)::uuid, null, now(), 'live' from generate_series(1, $1) g`, [NP * NV]);
    await su(`insert into highland.hs_events (sid, seq, name, props, ts) select 'sz-' || g || '-' || v, e,
        case when e = $3 then 'page_hide' when e = 5 then 'victory' else 'wave_end' end,
        case when e in (5, $3) then jsonb_build_object('sec', 300) else '{}'::jsonb end, now() - (v || ' hours')::interval + (e || ' seconds')::interval
      from generate_series(1, $1) g, generate_series(1, $2) v, generate_series(1, $3) e`, [NP, NV, NE]);
    await su(`insert into highland.hs_events (sid, seq, name, props) select 'sz-anon-' || g, e, 'wave_end', '{}' from generate_series(1, $1) g, generate_series(1, $2) e`, [NP * NV, NE]);
    // as autovacuum would have by then
    await su("analyze highland.hs_events"); await su("analyze highland.hs_sessions"); await su("analyze highland.hs_profiles");
    await pgc.query("select highland.hs_grant_superadmin_by_email('size-owner@example.com')");
    const time = async (fn, args) => { const t = Date.now(); const r = await rpc(SA, fn, args); return { ms: Date.now() - t, r }; };
    for (const [args, label] of [[{}, "by last seen"], [{ p_sort: "name", p_desc: false }, "by name"], [{ p_sort: "page" }, "by time on page"],
      [{ p_q: "size 19" }, "a search"], [{ p_offset: 2000 }, "a late page"]]) {
      const x = await time("hs_super_players", args);
      ok(x.ms < 6000, "the Players list " + label + ", with " + NP + " players and " + (NP * NV * NE) + " of their events: " + x.ms + " ms (at most 6,000)");
      if (!args.p_q) eq(x.r.total, (await su("select count(*)::int n from highland.hs_profiles"))[0].n, "(every player counted)");
    }
    const one = await time("hs_super_player", { p_user: (await su("select md5('sz-u7')::uuid::text id"))[0].id });
    ok(one.ms < 1000, "a player's page among them: " + one.ms + " ms (at most 1,000)");
    eq([one.r.player.visits, one.r.player.battles, one.r.player.battle_sec, one.r.player.page_sec, one.r.visits.length], [NV, NV, NV * 300, NV * 300, NV],
      "and his numbers are right: 10 visits, 10 battles of 300 s, 10 page_hides of 300 s");
  } finally { await clean(); await pgc.end(); }
});

group("delete", async () => {
  const D1 = "11111111-1111-4111-8111-111111111111";
  // what A has by now: a profile, saves on both channels, runs, scores, board rows, visits that carried him and
  // the same device's visits from before any sign-in, rate counters; and, outside the game, the shared sign-in
  // service's account, its identities and its log, which "Delete my account" must leave alone (RULINGS S10)
  await rpc(null, "hs_track", { p_ctx: { aid: D1, sid: "sess-pre-signin" }, p_events: [{ n: "page_load", q: 1 }] });
  // a third device a visitor plays on (no account), and B on a device of his own, first as a visitor (its counter
  // is the device's) and then signed in: neither is A's to remove
  const D3 = "36363636-3636-4636-8636-363636363636", DB = "47474747-4747-4747-8747-474747474747";
  await rpc(null, "hs_track", { p_ctx: { aid: D3, sid: "sess-d3-visitor" }, p_events: [{ n: "page_load", q: 1 }] });
  await rpc(null, "hs_track", { p_ctx: { aid: DB, sid: "sess-b-dev-anon" }, p_events: [{ n: "page_load", q: 1 }] });
  await rpc(U.B, "hs_track", { p_ctx: { aid: DB, sid: "sess-b-own-dev" }, p_events: [{ n: "page_load", q: 1 }] });
  await su(`insert into auth.audit_log_entries (payload, ip_address) values
    (json_build_object('actor_id', $1::text, 'actor_username', 'a@example.com', 'action', 'login'), '203.0.113.7'),
    (json_build_object('actor_id', $2::text, 'actor_username', 'b@example.com', 'action', 'login'), '203.0.113.8')`, [U.A, U.B]);
  await su("insert into highland.hs_admins (user_id, note) values ($1, 'for the test') on conflict do nothing", [U.A]);
  const has = async (u) => (await su(`select (select count(*) from highland.hs_profiles where user_id = $1) + (select count(*) from highland.hs_saves where user_id = $1)
    + (select count(*) from highland.hs_runs where user_id = $1) + (select count(*) from highland.hs_scores where user_id = $1)
    + (select count(*) from highland.hs_score_best where user_id = $1) + (select count(*) from highland.hs_sessions where uid = $1)
    + (select count(*) from highland.hs_admins where user_id = $1) + (select count(*) from highland.hs_rate where key = $1::text) as n`, [u]))[0].n;
  const shared = async (u) => (await su(`select (select count(*) from auth.users where id = $1)::int as users, (select count(*) from auth.identities where user_id = $1)::int as ids,
    (select count(*) from auth.audit_log_entries where payload ->> 'actor_id' = $1::text)::int as log`, [u]))[0];
  ok(await has(U.A) > 8, "A has rows in every table of highland before (" + await has(U.A) + ")");
  const bBefore = await has(U.B), sharedA = await shared(U.A), sharedB = await shared(U.B), users = (await su("select count(*)::int n from auth.users"))[0].n;
  ok(sharedA.users === 1 && sharedA.ids >= 1 && sharedA.log === 1, "and an account, an identity and a log line in the shared auth schema");
  // (migration 005, and 009) A's own account in a session of a one-time code (no session of the game's) cannot delete
  // A's game data; a password session is the game's own since 009 (the tenants' group deletes one)
  const aBefore = await has(U.A);
  const pw = await err(rpc(U.A + ":otp", "hs_delete_account", {}));
  ok(pw && pw.msg === "not_game_session" && pw.code === "42501", "A's account in a one-time code's session is refused hs_delete_account (" + (pw && pw.msg) + ")");
  eq(await has(U.A), aBefore, "and every row of A's is still there");
  ok((await su("select count(*)::int n from highland.hs_rate where key = $1", [D1]))[0].n > 0, "his device has a visitor's rate counter before");
  const bRate = (await su("select count(*)::int n from highland.hs_rate where key in (select aid::text from highland.hs_sessions where uid = $1)", [U.B]))[0].n;
  ok(bRate > 0, "B's devices have rate counters before (" + bRate + ")");
  const d3 = async () => (await su("select (select count(*) from highland.hs_sessions where aid = $1)::int as visits, (select count(*) from highland.hs_rate where key = $1::text)::int as rate", [D3]))[0];
  const d3Before = await d3();
  ok(d3Before.visits === 1 && d3Before.rate > 0, "the visitor's device has its visit and counter before (" + JSON.stringify(d3Before) + ")");
  const aAids = (await su("select coalesce(array_agg(distinct aid::text), '{}') a from highland.hs_sessions where uid = $1", [U.A]))[0].a;
  const anonOthers = async () => (await su("select count(*)::int n from highland.hs_sessions where uid is null and not (aid::text = any ($1::text[]))", [aAids]))[0].n;
  const anonBefore = await anonOthers();
  eq((await rpc(U.A, "hs_delete_account", {})).ok, true, "A deletes his account");
  eq((await su("select count(*)::int n from highland.hs_rate where key = $1", [D1]))[0].n, 0, "his devices' rate counters went with their visits");
  eq((await su("select count(*)::int n from highland.hs_rate where key in (select aid::text from highland.hs_sessions where uid = $1)", [U.B]))[0].n, bRate, "B's devices' counters stay");
  eq(await d3(), d3Before, "the visitor's device keeps its visit and its counter");
  eq(await anonOthers(), anonBefore, "every anonymous visit of a device that is not A's stays");
  eq(await has(U.A), 0, "every row of his in highland is gone: profile, saves, runs, scores, board rows, visits, rate counters, the admin's row");
  eq(await su("select sid, uid::text from highland.hs_sessions where aid = $1", [D1]), [], "and his device's visits from before the sign-in");
  eq(await shared(U.A), sharedA, "the shared sign-in account is untouched: auth.users, auth.identities and the sign-in log keep their rows");
  eq((await su("select count(*)::int n from auth.users"))[0].n, users, "nobody's account left auth.users");
  eq(await has(U.B), bBefore, "B is untouched");
  eq(await shared(U.B), sharedB, "and so is B's account");
  // the account's token still holds: it is an account that is no player any more, as an outsider's is
  eq((await rpc(U.A, "hs_profile_get", {})).name, null, "his token reads a profile with no name (the page shows the name card, or signs out)");
  for (const [fn, args] of [["hs_save_get", {}], ["hs_save_put", { p_expected: 0, p_data: { v: 1 } }],
      ["hs_run_begin", { p_mode: "campaign", p_level: "erebuni", p_diff: 1, p_ruleset: "2" }], ["hs_score_submit", { p_run: crypto.randomUUID(), p_stats: { won: true } }]]) {
    const e = await err(rpc(U.A, fn, args));
    ok(e && e.msg === "no_profile" && e.code === "42501", "after the deletion " + fn + " answers no_profile (" + (e && e.msg) + ")");
  }
  ok((await err(rpc(U.AD, "hs_stats", { p_days: 7 }))) === null, "the admin who stayed still reads the stats");
  ok((await errMsg(rpc(U.A, "hs_stats", { p_days: 7 }))) === "not_admin", "A's admin row went with his data");
  eq((await rpc(U.A, "hs_track", { p_ctx: { aid: "77777777-7777-4777-8777-777777777777", sid: "sess-ghost-0001" }, p_events: [{ n: "page_load", q: 1 }] })).accepted, 1,
    "its events are counted on a visitor's limits");
  eq((await su("select count(*)::int n from highland.hs_rate where key = $1", [U.A]))[0].n, 0, "not on a player's counter");
  eq((await rpc(U.A, "hs_delete_account", {})).ok, true, "deleting again (now not a player) removes that visit too");
  eq(await has(U.A), 0, "and leaves nothing of his in highland");
  // an account deleted from the shared sign-in service itself (by its admin, or another app): its token is no
  // longer signed in, and the foreign keys took its game rows with it
  const G = "00000000-0000-4000-8000-0000000000aa";
  await su("insert into auth.users (id, email) values ($1, 'gone@example.com')", [G]);
  await su("insert into auth.identities (provider, provider_id, user_id) values ('discord', 'd-gone', $1)", [G]);
  eq((await rpc(G, "hs_profile_set_name", { p_name: "Leaving Soon" })).ok, true, "a player joins");
  await su("delete from auth.users where id = $1", [G]);
  eq((await has(G)) - (await su("select count(*)::int n from highland.hs_rate where key = $1", [G]))[0].n, 0,
    "the sign-in service deletes his account: his profile and save go with it (on delete cascade; his visits, whose uid has no foreign key, and a rate counter, keyed by text, do not: the owner's checklist removes the game data first)");
  for (const [fn, args] of [["hs_profile_get", {}], ["hs_profile_set_name", { p_name: "Ghost" }], ["hs_save_get", {}], ["hs_delete_account", {}]]) {
    eq(await errMsg(rpc(G, fn, args)), "not_signed_in", "a token of an account the sign-in service deleted: " + fn + " answers not_signed_in");
  }
});

group("ceiling", async () => {
  // above ev_max_mb megabytes of events visitors' events are dropped; above one and a half times it, everyone's
  await su(`insert into highland.hs_sessions (sid, aid) values ('fill-0001-aaaa', 'e1000000-0000-4000-8000-000000000001')`);
  await su(`insert into highland.hs_events (sid, seq, name, props) select 'fill-0001-aaaa', g, 'pad', jsonb_build_object('p', repeat(md5(g::text), 40)) from generate_series(1, 1700) g`);
  const both = "(pg_total_relation_size('highland.hs_events') + pg_total_relation_size('highland.hs_sessions')) / 1048576.0";
  const mb = (await su("select " + both + " as m"))[0].m;
  const cap = Math.max(1, Math.ceil(mb / 1.5));
  ok(mb > cap && mb <= cap * 1.5, "the tables hold " + Number(mb).toFixed(2) + " MB for a ceiling of " + cap);
  await su("update highland.hs_config set value = $1 where key = 'ev_max_mb'", [JSON.stringify(cap)]);
  const V = "e1000000-0000-4000-8000-000000000002";
  eq((await rpc(null, "hs_track", { p_ctx: { aid: V, sid: "ceil-0001-aaaa" }, p_events: [{ n: "page_load" }] })).accepted, 0, "over the ceiling a visitor's events are dropped");
  eq((await rpc(U.B, "hs_track", { p_ctx: { aid: V, sid: "ceil-0002-aaaa" }, p_events: [{ n: "page_load" }] })).accepted, 1, "a player's are still kept");
  await su("update highland.hs_config set value = $1 where key = 'ev_max_mb'", [JSON.stringify(Math.max(0, Math.floor(mb / 2) - 1))]);
  eq((await rpc(U.B, "hs_track", { p_ctx: { aid: V, sid: "ceil-0002-aaaa" }, p_events: [{ n: "page_load" }] })).accepted, 0, "over one and a half times it, a player's too");
  // P4 review 6: the visits count toward the ceiling too. The events alone under it, the visits put it over
  const evOnly = Number((await su("select pg_total_relation_size('highland.hs_events') / 1048576.0 as m"))[0].m);
  const cap2 = Math.ceil(evOnly + 0.01);
  for (let i = 0; i < 40 && Number((await su("select " + both + " as m"))[0].m) <= cap2 + 0.1; i++)
    await su(`insert into highland.hs_sessions (sid, aid, build, lang, ref) select 'pad-' || $1 || '-' || g, 'e1000000-0000-4000-8000-000000000003', repeat('b', 60), 'en-US', repeat('r', 60)
      from generate_series(1, 3000) g`, [i]);
  const sum2 = Number((await su("select " + both + " as m"))[0].m);
  ok(evOnly < cap2 && sum2 > cap2 && sum2 <= cap2 * 1.5, "events " + evOnly.toFixed(2) + " MB and with the visits " + sum2.toFixed(2) + " MB, for a ceiling of " + cap2);
  await su("update highland.hs_config set value = $1 where key = 'ev_max_mb'", [JSON.stringify(cap2)]);
  eq((await rpc(null, "hs_track", { p_ctx: { aid: V, sid: "ceil-0003-aaaa" }, p_events: [{ n: "page_load" }] })).accepted, 0, "a visitor's events are dropped when the visits put the tables over");
  const st = await rpc(U.AD, "hs_stats", { p_days: 7, p_cards: ["totals"] });
  ok(Number(st.events_mb) > cap2, "and the stats page's Health card sees the same megabytes (" + st.events_mb + ")");
  await su("delete from highland.hs_sessions where sid like 'pad-%'");
  await su("update highland.hs_config set value = '1024' where key = 'ev_max_mb'");
});

// migration 007 (P5): the victory page's " · your best" (beat_all, beat_week), what a run was in the answer, the
// defenders a board row's battle began with (lives_max), and the owner's two switches enforced by hs_run_begin
group("boards", async () => {
  const P = "00000000-0000-4000-8000-0000000005a1", Q = "00000000-0000-4000-8000-0000000005a2";
  await su("insert into auth.users (id, email) values ($1, 'p5-a@example.com'), ($2, 'p5-b@example.com') on conflict do nothing", [P, Q]);
  await su("insert into auth.identities (provider, provider_id, user_id) values ('google', 'g-p5a', $1), ('google', 'g-p5b', $2) on conflict do nothing", [P, Q]);
  eq((await rpc(P, "hs_profile_set_name", { p_name: "Boardone" })).ok, true, "a player for the boards");
  eq((await rpc(Q, "hs_profile_set_name", { p_name: "Boardtwo" })).ok, true, "and a second");
  const good = { won: true, lives: 14, waves: 10, sim_sec: 600, spent: 900, earned: 3000, loadout: "std", build: "p5" };
  // a board of its own: Erebuni on Hard under ruleset 2 (no other group posts there)
  const post = async (who, st) => {
    const b = await runBegin(who, "campaign", "erebuni", 2, "2");
    await su("update highland.hs_runs set started_at = started_at - interval '40 minutes' where id = $1", [b.run_id]);
    return rpc(who, "hs_score_submit", { p_run: b.run_id, p_stats: st });
  };
  let a = await post(P, { ...good, lives: 10 });
  ok(a.accepted && a.best_all === true && a.beat_all === false && a.beat_week === false, "a first score is the player's best, and beats no best of his (" + JSON.stringify([a.best_all, a.beat_all, a.beat_week]) + ")");
  ok(a.mode === "campaign" && a.level === "erebuni" && a.diff === 2 && a.loadout === "std" && a.day === null, "the answer says what the run was");
  const s1 = a.score;
  a = await post(P, { ...good, lives: 8 });
  ok(a.accepted && a.score < s1 && a.best_all === false && a.beat_all === false && a.beat_week === false, "a lower score beats nothing");
  a = await post(P, { ...good, lives: 14 });
  ok(a.accepted && a.score > s1 && a.best_all === true && a.beat_all === true && a.beat_week === true, "a higher one beats his best, all time and this week");
  eq(a.score, ref.scoreOf({ ...good, lives: 14 }, ref.boundsOf(R2, "erebuni", 2)), "and is scored as ref.js scores it");
  // a new week: the week's best is beaten by nothing yet; the all-time one stands
  await setClock("7 days");
  a = await post(P, { ...good, lives: 12 });
  ok(a.accepted && a.beat_all === false && a.beat_week === false && a.best_week === true && a.rank_week === 1, "the next week a lower score is that week's first, and beats no best");
  await setClock("");
  await post(Q, { ...good, lives: 11 });
  const bd = await rpc(Q, "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 2, p_loadout: "std", p_ruleset: "2" });
  ok(bd.rows.length === 2 && bd.rows.every(r => r.lives_max === 14) && bd.me && bd.me.lives_max === 14 && bd.me.lives === 11, "board rows and the caller's own carry lives_max, Hard's 14 (" + JSON.stringify(bd.rows.map(r => r.lives_max)) + ")");
  const vb = await rpc(null, "hs_board", { p_mode: "campaign", p_level: "erebuni", p_diff: 2, p_loadout: "std", p_ruleset: "2", p_period: "week" });
  ok(vb.rows.length === 2 && vb.rows[0].name === "Boardone" && vb.rows[0].lives_max === 14 && vb.me === null, "a visitor's board too, this week");
  // the owner's switches: the boards off, no campaign run begins (and nothing is written); the daily off, no daily run
  const runs = async () => Number((await su("select count(*) as n from highland.hs_runs where user_id = $1", [P]))[0].n);
  const n0 = await runs();
  const held = await runBegin(P, "campaign", "erebuni", 2, "2");
  await su("insert into highland.hs_config (key, value) values ('boards', 'false') on conflict (key) do update set value = excluded.value");
  const off = await runBegin(P, "campaign", "erebuni", 2, "2");
  ok(off.ok === false && off.reason === "boards_off" && !off.run_id, "with the boards off no campaign run begins (" + JSON.stringify(off) + ")");
  eq(await runs(), n0 + 1, "and no run is written");
  eq((await rpc(null, "hs_config", {})).boards, false, "hs_config tells every visitor");
  await su("update highland.hs_runs set started_at = started_at - interval '40 minutes' where id = $1", [held.run_id]);
  ok((await rpc(P, "hs_score_submit", { p_run: held.run_id, p_stats: good })).accepted === true, "a run begun before the switch still posts");
  await su("insert into highland.hs_config (key, value) values ('daily', 'false') on conflict (key) do update set value = excluded.value");
  const dOff = await runBegin(P, "daily", "erebuni", 1, "2", "thin");
  ok(dOff.ok === false && dOff.reason === "daily_off", "with the daily off no daily run begins (" + JSON.stringify(dOff) + ")");
  eq(Number((await su("select count(*) as n from highland.hs_runs where user_id = $1 and mode = 'daily'", [P]))[0].n), 0, "and no attempt is spent");
  await su("delete from highland.hs_config where key in ('boards', 'daily')");
  ok((await runBegin(P, "campaign", "erebuni", 2, "2")).ok === true, "the boards on again: a run begins");
  ok((await err(runBegin(null, "campaign", "erebuni", 2, "2"))) !== null, "a visitor still begins none");
});

// ------------------------------------------------------------------ migration 009: the game's email sign-in
// Down to 008: a password session reaches nothing and an email account cannot become a player, as before; up to 009
// again: both are the game's own, while the admin's functions and the owner's grant still ask for a provider.
group("email_signin", async (ctx) => {
  const { migrate } = require("./migrate");
  const pgc = await ctx.db.client(ctx.name, "postgres");
  const M = "00000000-0000-4000-8000-0000000000e4", MP = M + ":password", G = "00000000-0000-4000-8000-0000000000e5";
  // a player of Google's (G), and an account of the email form (M)
  await su("insert into auth.users (id, email, email_confirmed_at) values ($1, 'g-player@example.com', now()) on conflict do nothing", [G]);
  await su("insert into auth.identities (provider, provider_id, user_id, email) values ('google', 'g-e5', $1::uuid, 'g-player@example.com') on conflict do nothing", [G]);
  eq((await rpc(G, "hs_profile_set_name", { p_name: "Google Player" })).ok, true, "a player of Google's");
  await su("insert into auth.users (id, email, email_confirmed_at) values ($1, 'mail-only@example.com', now()) on conflict do nothing", [M]);
  await su("insert into auth.identities (provider, provider_id, user_id, email) values ('email', $1::text, $1::uuid, 'mail-only@example.com') on conflict do nothing", [M]);
  try {
    eq(await migrate({ client: pgc, target: 8 }), 8, "down to 008");
    ok(/not_game_session/.test(await errMsg(rpc(G + ":password", "hs_save_get", {}))), "at 008 a password session is refused hs_save_get");
    ok(/not_game_session/.test(await errMsg(rpc(MP, "hs_profile_set_name", { p_name: "Mail Only" }))), "and the name card");
    ok(/not_game_account/.test(await errMsg(rpc(M, "hs_profile_set_name", { p_name: "Mail Only" }))), "and an email account cannot become a player even in a provider's session");
    eq(await migrate({ client: pgc }), 9, "up to 009 again");
    eq((await rpc(G + ":password", "hs_save_get", {})).version >= 0, true, "at 009 a password session reads its save");
    eq((await rpc(MP, "hs_profile_set_name", { p_name: "Mail Only" })).ok, true, "and an email account becomes a player");
    ok(/not_admin/.test(await errMsg(rpc(U.AD + ":password", "hs_stats", { p_days: 7 }))), "while the admin's account in a password session is no admin");
    eq((await rpc(U.AD, "hs_stats", { p_days: 7 })) !== null, true, "and in a provider's session is one");
    const g = await err(pgc.query("select highland.hs_grant_superadmin_by_email('mail-only@example.com')"));
    ok(g && /not_game_account/.test(g.msg || g.message || ""), "and the owner's grant refuses an account that never signed in with a provider (" + (g && (g.msg || g.message)) + ")");
    eq((await rpc(MP, "hs_delete_account", {})).ok, true, "the email player deletes his account");
  } finally { await pgc.end(); }
});

group("handoff", async (ctx) => {
  if (!ctx.handoff) {
    ok((await su("select to_regprocedure('highland.hs_handoff_put(text, text)') is null as x"))[0].x === true, "without its file the handoff does not exist");
    return;
  }
  const id = "h".repeat(40), code = "009e5066-fc11-4eca-8c8c-6fd82aa263f2";
  eq((await rpc(null, "hs_handoff_put", { p_id: id, p_code: code })).ok, true, "a visitor leaves a code");
  eq((await rpc(null, "hs_handoff_take", { p_id: id })).code, code, "the waiting window takes it");
  ok((await rpc(null, "hs_handoff_take", { p_id: id })).code === null, "once");
  for (const [i, c, what] of [["short", code, "an id too short"], [id, "<script>", "a code with markup"], ["x".repeat(65), code, "an id too long"]]) {
    eq(await errMsg(rpc(null, "hs_handoff_put", { p_id: i, p_code: c })), "handoff_invalid", "refused: " + what);
  }
  const id2 = "i".repeat(40);
  for (let i = 0; i < 3; i++) await rpc(null, "hs_handoff_put", { p_id: id2, p_code: code });
  eq(await errMsg(rpc(null, "hs_handoff_put", { p_id: id2, p_code: code })), "rate_limited", "one id takes three puts, not four");
  const id3 = "j".repeat(40);
  await rpc(null, "hs_handoff_put", { p_id: id3, p_code: code });
  await setClock("6 minutes");
  ok((await rpc(null, "hs_handoff_take", { p_id: id3 })).code === null, "a code older than five minutes is not handed over");
  await setClock("");
  ok(/permission denied/.test(await errMsg(as(null, "select * from highland.hs_handoff"))), "nobody reads the table");
});

// ------------------------------------------------------------------ run
async function suite(db, name, handoff) {
  const warnings = [];
  await db.createDatabase(name, { schema: true, roundTrip: true, handoff, onNotice: m => { if (m.severity === "WARNING") warnings.push(m.message); } });
  admin = await db.client(name, "supabase_admin");
  DBH = db; DBN = name;
  api = await db.client(name, "authenticator");
  api2 = await db.client(name, "authenticator");
  clock = "";
  // the test accounts, each of the game's own sign-in (an identity with Google, Facebook or Discord)
  for (const [k, id] of Object.entries(U)) {
    await admin.query("insert into auth.users (id, email) values ($1, $2)", [id, k.toLowerCase() + "@example.com"]);
    await admin.query("insert into auth.identities (provider, provider_id, user_id, email) values ($1, $2, $3, $4)",
      [["google", "facebook", "discord"][id.charCodeAt(id.length - 1) % 3], "p-" + k, id, k.toLowerCase() + "@example.com"]);
  }
  await admin.query("insert into highland.hs_admins (user_id) values ($1)", [U.AD]);
  const ctx = { handoff, warnings, safeupdate: !!db.safeupdate, db, name };
  for (const g of GROUPS) {
    if (ONLY.length && !ONLY.includes(g.name)) continue;
    groupName = g.name + (handoff ? "+handoff" : ""); groupCount = 0; groupFail = 0;
    const t0 = Date.now();
    try { await g.fn(ctx); } catch (e) {
      failed++; total++; groupFail++; console.log("FAIL [" + groupName + "] stopped: " + (e.detail ? "(" + e.detail + ") " : "") + (e.stack || e.message));
      for (const c of [admin, api, api2]) await c.query("rollback").catch(() => {});
    }
    await setClock("");
    console.log((groupFail ? "FAIL " : "ok   ") + groupName.padEnd(18) + String(groupCount).padStart(4) + " assertions" + (groupFail ? ", " + groupFail + " failed" : "") + "  (" + (Date.now() - t0) + " ms)");
  }
  await admin.end(); await api.end(); await api2.end();
}

// ------------------------------------------------------------------ the migrations themselves
// What the database holds of highland, as text that two states can be compared by: every table's columns,
// constraints, indexes, row level security and grants; every function's signature, body, settings and grants; the
// views, the policies, the schema's grants and default privileges; the bookkeeping (without its times) and the
// starting rows.
const INSIDE = `
  select 'col ' || c.relname || '.' || a.attname || ' ' || format_type(a.atttypid, a.atttypmod) || ' ' || a.attnotnull || ' ' || coalesce(pg_get_expr(d.adbin, d.adrelid), '') || ' ' || a.attidentity::text
    from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
    where n.nspname = 'highland' and a.attnum > 0 and not a.attisdropped
  union all select 'rel ' || c.relname || ' ' || c.relkind::text || ' rls=' || c.relrowsecurity || ' force=' || c.relforcerowsecurity || ' acl=' || coalesce(c.relacl::text, '') || ' opt=' || coalesce(c.reloptions::text, '') || ' owner=' || pg_get_userbyid(c.relowner)
    from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'highland'
  union all select 'con ' || conrelid::regclass::text || ' ' || conname || ' ' || pg_get_constraintdef(oid) from pg_constraint where connamespace = 'highland'::regnamespace
  union all select 'idx ' || pg_get_indexdef(i.indexrelid) from pg_index i join pg_class c on c.oid = i.indexrelid where c.relnamespace = 'highland'::regnamespace
  union all select 'fn ' || p.oid::regprocedure::text || ' ' || md5(p.prosrc) || ' ' || p.prosecdef || ' ' || p.provolatile::text || ' ' || coalesce(p.proconfig::text, '') || ' acl=' || coalesce(p.proacl::text, '') || ' owner=' || pg_get_userbyid(p.proowner)
    from pg_proc p where p.pronamespace = 'highland'::regnamespace
  union all select 'view ' || c.relname || ' ' || md5(pg_get_viewdef(c.oid)) from pg_class c where c.relnamespace = 'highland'::regnamespace and c.relkind = 'v'
  union all select 'pol ' || polrelid::regclass::text || ' ' || polname || ' ' || polcmd::text || ' ' || polpermissive || ' ' || polroles::regrole[]::text || ' ' || coalesce(pg_get_expr(polqual, polrelid), '') || ' ' || coalesce(pg_get_expr(polwithcheck, polrelid), '')
    from pg_policy where polrelid in (select oid from pg_class where relnamespace = 'highland'::regnamespace)
  union all select 'schema acl=' || coalesce(nspacl::text, '') || ' owner=' || pg_get_userbyid(nspowner) from pg_namespace where nspname = 'highland'
  union all select 'defacl ' || pg_get_userbyid(defaclrole) || ' ' || defaclobjtype::text || ' ' || defaclacl::text from pg_default_acl where defaclnamespace = 'highland'::regnamespace
  union all select 'mig ' || version || ' ' || name || ' ' || checksum from highland.schema_migrations
  union all select 'cfg ' || key || '=' || value::text from highland.hs_config
  union all select 'blk ' || pattern || ' ' || kind from highland.hs_name_blocklist
  order by 1`;
// and everything else in the database: the other apps' schemas, tables, functions, grants and policies, the
// default privileges (global and per schema), extensions, and the roles' settings
const OUTSIDE = `
  select 'ns ' || nspname || ' acl=' || coalesce(nspacl::text, '') from pg_namespace where nspname <> 'highland' and nspname !~ '^pg_(toast|temp)'
  union all select 'rel ' || n.nspname || '.' || c.relname || ' ' || c.relkind::text || ' rls=' || c.relrowsecurity || ' acl=' || coalesce(c.relacl::text, '')
    from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname not in ('highland', 'pg_catalog', 'information_schema', 'pg_toast')
  union all select 'fn ' || p.oid::regprocedure::text || ' ' || md5(p.prosrc) || ' acl=' || coalesce(p.proacl::text, '')
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname not in ('highland', 'pg_catalog', 'information_schema')
  union all select 'pol ' || polrelid::regclass::text || ' ' || polname from pg_policy where polrelid not in (select oid from pg_class where relnamespace = to_regnamespace('highland'))
  union all select 'defacl ' || pg_get_userbyid(defaclrole) || ' ' || coalesce(defaclnamespace::regnamespace::text, '(global)') || ' ' || defaclobjtype::text || ' ' || defaclacl::text
    from pg_default_acl where defaclnamespace is distinct from to_regnamespace('highland')
  union all select 'ext ' || extname || ' ' || extversion from pg_extension
  union all select 'roleset ' || coalesce(setrole::regrole::text, '*') || ' ' || coalesce((select datname from pg_database where oid = setdatabase), '*') || ' ' || setconfig::text from pg_db_role_setting
  union all select 'role ' || rolname || ' ' || rolsuper || rolbypassrls || rolcanlogin || ' ' || coalesce(rolconfig::text, '') from pg_roles where rolname !~ '^pg_'
  union all select 'trg ' || tgrelid::regclass::text || ' ' || tgname from pg_trigger where not tgisinternal
  union all select 'evt ' || evtname from pg_event_trigger
  order by 1`;

async function migrationsSuite(db) {
  const { migrate, list } = require("./migrate");
  const sqlcheck = require("./sqlcheck");
  groupName = "migrations"; groupCount = 0; groupFail = 0;
  const t0 = Date.now();
  const all = list();
  // static checks of every file: the shared server's rules, read from the text
  const files = sqlcheck.allFiles();
  ok(files.length >= all.length * 2 + 1, "the files: " + files.map(f => require("path").basename(f)).join(", "));
  for (const f of files) {
    const p = sqlcheck.problems(f);
    eq(p, [], require("path").basename(f) + ": every UPDATE and DELETE has a WHERE, nothing is made, granted or dropped outside highland, no CASCADE, search_path pinned");
  }
  // and the static check can fail: a file with each mistake it looks for
  const tmp = require("path").join(require("os").tmpdir(), "hs-sqlcheck-" + process.pid + ".sql");
  require("fs").writeFileSync(tmp, "delete from highland.hs_rate;\nupdate highland.hs_config set value = '1';\ncreate table public.x (a int);\ndrop table highland.hs_rate cascade;\n" +
    "create function highland.f() returns int language sql as $$ select 1 $$;\ngrant select on table public.t to anon;\ncreate schema hs_private;\n" +
    "insert into highland.a (k) values (1) on conflict (k) do update set k = 2 where highland.a.k = 1;\nselect 1 from highland.t for update;\n");
  const caught = sqlcheck.problems(tmp).map(x => x.replace(/^.*?:(\d+): /, "$1 "));
  require("fs").unlinkSync(tmp);
  eq(caught.map(x => x.split(" ")[0]).sort(), ["1", "2", "3", "3", "4", "5", "6", "7"], "the static check finds each of seven planted mistakes, and nothing in the two lawful lines (" + caught.join("; ") + ")");

  await db.createDatabase("hs_mig", {});
  const pgc = await db.client("hs_mig", "postgres");
  const sup = await db.client("hs_mig", "supabase_admin");
  const q = async (sql) => (await sup.query(sql)).rows.map(r => Object.values(r)[0]);
  try {
    const outside0 = await q(OUTSIDE);
    ok(outside0.some(x => /public\.pathstream_items/.test(x)) && outside0.some(x => /reqstream\.requests/.test(x)), "the neighbours are there before (public.pathstream_items, reqstream.requests)");
    // Supabase's global default privileges grant what postgres makes, in any schema: the reason for the lockdown
    await pgc.query("begin; create schema highland_probe; create table highland_probe.t (a int)");
    const wide = (await pgc.query("select has_table_privilege('anon', 'highland_probe.t', 'select') a, has_table_privilege('service_role', 'highland_probe.t', 'delete') s")).rows[0];
    await pgc.query("rollback");
    ok(wide.a && wide.s, "on this stand-in as on Supabase, a table postgres makes in a new schema is granted to anon and service_role at once");
    // up, one at a time, as postgres; the superuser's connection is moved to postgres
    for (let v = 1; v <= all.length; v++) {
      const at = await migrate({ client: v === 1 ? sup : pgc, target: v });
      eq(at, v, "up to " + v + (v === 1 ? " (from a superuser's connection, moved to postgres)" : ""));
      const g = await q(`select c.relname || ':' || r.role from pg_class c join pg_namespace n on n.oid = c.relnamespace, (values ('anon'), ('authenticated'), ('service_role')) r(role)
        where n.nspname = 'highland' and c.relkind in ('r', 'v', 'S') and (has_table_privilege(r.role, c.oid, 'select') or has_table_privilege(r.role, c.oid, 'insert'))
        union all select p.proname || ':' || r.role from pg_proc p join pg_namespace n on n.oid = p.pronamespace, (values ('anon'), ('authenticated'), ('service_role')) r(role)
        where n.nspname = 'highland' and has_function_privilege(r.role, p.oid, 'execute')`);
      eq(g.filter(x => !/^hs_[a-z_]+:(anon|authenticated)$/.test(x)), [], "after migration " + v + ": no table, view, sequence or helper is granted to an API role, whatever the default privileges gave");
      if (v === 2) eq((await q(`select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'highland' and has_function_privilege('authenticated', p.oid, 'execute')`))[0], 0,
        "after 002 (before 003) no function of highland is executable by authenticated");
    }
    eq(await q("select owner from (select pg_get_userbyid(proowner) owner from pg_proc where pronamespace = 'highland'::regnamespace union select pg_get_userbyid(relowner) from pg_class where relnamespace = 'highland'::regnamespace) x"),
      ["postgres"], "everything of highland belongs to postgres");
    const full = await q(INSIDE);
    const outsideUp = await q(OUTSIDE);
    eq(outsideUp.filter(x => !outside0.includes(x)), [], "applying the migrations changed nothing outside highland (new: none)");
    eq(outside0.filter(x => !outsideUp.includes(x)), [], "and removed nothing outside it");
    // each migration's down, then its up again: the schema comes back the same
    const states = { [all.length]: full };
    for (let v = all.length; v >= 1; v--) {
      await migrate({ client: pgc, target: v - 1 });
      const below = (await q("select to_regnamespace('highland') is not null"))[0] ? await q(INSIDE) : [];
      states[v - 1] = below;
      await migrate({ client: pgc, target: v });
      const again = await q(INSIDE);
      eq(again.filter(x => !states[v].includes(x)).concat(states[v].filter(x => !again.includes(x)).map(x => "missing: " + x)), [],
        "migration " + String(v).padStart(3, "0") + ": down then up again gives the same schema (" + states[v].length + " facts)");
      await migrate({ client: pgc, target: v - 1 });
      eq(await q(OUTSIDE), outside0, "migration " + String(v).padStart(3, "0") + "'s down left everything outside highland as it was");
    }
    eq((await q("select to_regnamespace('highland') is null"))[0], true, "rolled back to 0: the schema highland is gone");
    eq(await q(`select n.nspname || '.' || c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relname like 'hs\\_%' or c.relname = 'schema_migrations'
      union all select proname from pg_proc where proname like 'hs\\_%' or proname like '\\_member%'`), [], "and nothing of the game is left anywhere");
    eq(await q(OUTSIDE), outside0, "everything outside highland is as it was before the first migration");
    await migrate({ client: pgc });
    eq(await q(INSIDE), full, "applied again from nothing: the same schema as the first time");
    // a migration whose file changed after it was applied stops the run
    const fs = require("fs"), path = require("path");
    const dir = fs.mkdtempSync(path.join(require("os").tmpdir(), "hs-mig-"));
    for (const f of fs.readdirSync(require("./migrate").DIR)) fs.copyFileSync(path.join(require("./migrate").DIR, f), path.join(dir, f));
    fs.appendFileSync(path.join(dir, "002_functions.up.sql"), "\n-- changed\n");
    const e = await err(migrate({ client: pgc, dir, target: 3 }));
    ok(e && /changed since/.test(e.msg), "a migration applied from a file that changed since stops the run (" + (e && e.msg.slice(0, 80)) + ")");
    fs.rmSync(dir, { recursive: true, force: true });
    eq(await q(INSIDE), full, "and changed nothing");
    // a failing migration keeps nothing of itself
    const dir2 = fs.mkdtempSync(path.join(require("os").tmpdir(), "hs-mig-"));
    for (const f of fs.readdirSync(require("./migrate").DIR)) fs.copyFileSync(path.join(require("./migrate").DIR, f), path.join(dir2, f));
    // (numbered after the newest real one)
    const nb = String(list().length + 1).padStart(3, "0");
    fs.writeFileSync(path.join(dir2, nb + "_broken.up.sql"), "create table highland.hs_half (a int);\nselect 1/0;\n");
    fs.writeFileSync(path.join(dir2, nb + "_broken.down.sql"), "drop table highland.hs_half;\n");
    const e2 = await err(migrate({ client: pgc, dir: dir2 }));
    ok(e2 && /division by zero/.test(e2.msg), "a migration that fails stops the run (" + (e2 && e2.msg) + ")");
    fs.rmSync(dir2, { recursive: true, force: true });
    eq(await q(INSIDE), full, "and leaves nothing of itself (one transaction)");
    // a mistaken wide grant, put right by the next run
    await sup.query("grant select on all tables in schema highland to anon, authenticated, service_role; grant execute on all functions in schema highland to anon, service_role");
    ok((await q("select has_table_privilege('anon', 'highland.hs_saves', 'select')"))[0] === true, "(a mistaken wide grant, typed by hand)");
    await migrate({ client: pgc, regrant: true });
    eq(await q(INSIDE), full, "migrate.js regrant takes it all back to exactly 003's grants");
  } finally { await pgc.end(); await sup.end(); }
  console.log((groupFail ? "FAIL " : "ok   ") + groupName.padEnd(18) + String(groupCount).padStart(4) + " assertions" + (groupFail ? ", " + groupFail + " failed" : "") + "  (" + (Date.now() - t0) + " ms)");
}

(async () => {
  const t0 = Date.now();
  let db;
  try {
    db = await pgtemp.start({ name: "sqltests" });
    const v = await (async () => { const c = await db.client("postgres"); const r = await c.query("show server_version"); await c.end(); return r.rows[0].server_version; })();
    console.log("PostgreSQL " + v + " at " + db.dir + " (thrown away at the end)");
    if (!ONLY.length || ONLY.includes("migrations")) {
      console.log("-- the migrations: static checks, each one's down and up again, nothing outside highland touched" + (db.safeupdate ? "" : " (pg-safeupdate's stand-in not built: the static check stands for it)"));
      try { await migrationsSuite(db); } catch (e) { failed++; total++; console.log("FAIL [migrations] stopped: " + (e.stack || e.message)); }
    }
    console.log("-- the migrations applied, rolled back to 0 and applied again in a fresh database" + (db.safeupdate ? ", the API's sessions under pg-safeupdate (its test stand-in)" : ""));
    await suite(db, "hs_main", false);
    if (!ONLY.length || ONLY.includes("handoff") || ONLY.includes("structure")) {
      console.log("-- again with the optional handoff (deploy/supabase/optional/handoff.up.sql) loaded beside it");
      const keep = GROUPS.slice();
      GROUPS.length = 0; GROUPS.push(...keep.filter(g => ["structure", "handoff"].includes(g.name)));
      await suite(db, "hs_handoff", true);
    }
  } catch (e) {
    failed++; console.log("FAIL the suite could not run: " + (e.stack || e.message));
    if (db) console.log(db.log().split("\n").slice(-20).join("\n"));
  } finally {
    if (db && !ARGS.includes("--keep")) await db.stop();
  }
  console.log("RESULT sql-tests: " + total + " assertions, " + failed + " failed (" + Math.round((Date.now() - t0) / 1000) + " s)");
  process.exit(failed ? 1 : 0);
})();
