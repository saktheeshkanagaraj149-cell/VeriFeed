#!/usr/bin/env node
// Operator tool: list logs with usage, or change a log's plan.
//   npm run plan -- list
//   npm run plan -- set <slug> <free|growth|enterprise>
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { Client } = require("pg");
const PLANS = ["free", "growth", "enterprise"];

const env = readFileSync(new URL("../apps/web/.env.local", import.meta.url), "utf8");
const url = process.env.DATABASE_URL || env.match(/^DATABASE_URL=(.*)$/m)?.[1]?.trim();
if (!url) throw new Error("DATABASE_URL not found in apps/web/.env.local");

const [cmd, slug, plan] = process.argv.slice(2);
const db = new Client({ connectionString: url, ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: false } });
await db.connect();
try {
  if (cmd === "set") {
    if (!slug || !PLANS.includes(plan)) throw new Error(`usage: npm run plan -- set <slug> <${PLANS.join("|")}>`);
    const r = await db.query("update public.vf_tenants set plan = $2 where slug = $1 and id <> 'demo' returning slug, plan", [slug, plan]);
    console.log(r.rowCount ? `${slug} -> ${plan}` : `No log with slug "${slug}"`);
  } else if (cmd === "list" || !cmd) {
    const r = await db.query(`
      select t.slug, t.name, t.plan,
             coalesce(sum(u.count) filter (where u.metric = 'entries'), 0)::int as entries_mtd,
             coalesce(sum(u.count) filter (where u.metric = 'api_calls'), 0)::int as api_calls_mtd
      from public.vf_tenants t
      left join public.vf_usage u on u.tenant_id = t.id and u.day >= date_trunc('month', now() at time zone 'utc')::date
      group by t.id order by t.created_at`);
    console.table(r.rows);
  } else {
    throw new Error("usage: npm run plan -- list | set <slug> <plan>");
  }
} finally {
  await db.end();
}
