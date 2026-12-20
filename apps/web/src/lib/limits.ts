import type { PoolClient } from "pg";
import { query } from "@/lib/db";
import { InputError } from "@/lib/errors";

// ---------------------------------------------------------------------------
// Plans (keep in sync with the pricing page)
// ---------------------------------------------------------------------------

export interface Plan {
  id: string;
  label: string;
  /** Decisions recorded per calendar month (UTC); null = unlimited. */
  monthlyEntries: number | null;
  /** If true, recording continues past the monthly allowance and the excess is metered as overage. */
  allowOverage: boolean;
  /** API requests per minute per key. */
  requestsPerMinute: number;
}

export const PLANS: Record<string, Plan> = {
  demo: { id: "demo", label: "Public demo", monthlyEntries: 5_000, allowOverage: false, requestsPerMinute: 60 },
  free: { id: "free", label: "Starter", monthlyEntries: 10_000, allowOverage: false, requestsPerMinute: 120 },
  growth: { id: "growth", label: "Growth", monthlyEntries: 500_000, allowOverage: true, requestsPerMinute: 1_200 },
  enterprise: { id: "enterprise", label: "Enterprise", monthlyEntries: null, allowOverage: true, requestsPerMinute: 6_000 },
};

export function planFor(planId: string | null | undefined): Plan {
  return PLANS[planId ?? "free"] ?? PLANS.free;
}

/** Per-IP limit for unauthenticated public endpoints. */
export const PUBLIC_REQUESTS_PER_MINUTE = 60;
/** Per-user limit for website (session) writes to the demo log. */
export const DEMO_WRITES_PER_MINUTE = 10;

// ---------------------------------------------------------------------------
// Fixed-window rate limiter in Postgres (works across server instances)
// ---------------------------------------------------------------------------

export class RateLimitError extends InputError {
  constructor(
    message: string,
    readonly headers: Record<string, string>
  ) {
    super(message, 429);
    this.name = "RateLimitError";
  }
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: Date;
  headers: Record<string, string>;
}

export async function consumeRateLimit(bucket: string, limit: number, windowSeconds = 60): Promise<RateLimitResult> {
  const res = await query<{ count: number; window_start: Date }>(
    `insert into public.vf_rate_limits (bucket, window_start, count)
     values ($1, to_timestamp(floor(extract(epoch from now()) / $2) * $2), 1)
     on conflict (bucket, window_start) do update set count = public.vf_rate_limits.count + 1
     returning count, window_start`,
    [bucket, windowSeconds]
  );
  const { count, window_start } = res.rows[0];
  const resetAt = new Date(new Date(window_start).getTime() + windowSeconds * 1000);
  const remaining = Math.max(0, limit - count);
  const retryAfter = Math.max(1, Math.ceil((resetAt.getTime() - Date.now()) / 1000));

  // Occasionally prune old windows.
  if (Math.random() < 0.01) {
    void query("delete from public.vf_rate_limits where window_start < now() - interval '1 day'").catch(() => {});
  }

  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(limit),
    "X-RateLimit-Remaining": String(remaining),
    "X-RateLimit-Reset": String(Math.floor(resetAt.getTime() / 1000)),
  };
  if (count > limit) headers["Retry-After"] = String(retryAfter);
  return { allowed: count <= limit, limit, remaining, resetAt, headers };
}

/** Throw a 429 if the bucket is exhausted; otherwise return headers to attach. */
export async function enforceRateLimit(bucket: string, limit: number, windowSeconds = 60) {
  const r = await consumeRateLimit(bucket, limit, windowSeconds);
  if (!r.allowed) {
    throw new RateLimitError(`Rate limit exceeded (${limit} requests per ${windowSeconds}s). Retry after ${r.headers["Retry-After"]}s.`, r.headers);
  }
  return r.headers;
}

/** Best-effort client IP. On Vercel x-forwarded-for is set by the platform; elsewhere it can be spoofed. */
export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip")?.trim() || "local";
}

export async function enforcePublicRateLimit(request: Request, route: string) {
  return enforceRateLimit(`ip:${clientIp(request.headers)}:${route}`, PUBLIC_REQUESTS_PER_MINUTE);
}

// ---------------------------------------------------------------------------
// Usage metering (daily counters per tenant and metric)
// ---------------------------------------------------------------------------

export type Metric = "entries" | "api_calls";

type Runner = Pick<PoolClient, "query">;

export async function incrementUsage(tenantId: string, metric: Metric, by = 1, db?: Runner) {
  const sql = `insert into public.vf_usage (tenant_id, day, metric, count)
               values ($1, (now() at time zone 'utc')::date, $2, $3)
               on conflict (tenant_id, day, metric) do update set count = public.vf_usage.count + excluded.count`;
  if (db) await db.query(sql, [tenantId, metric, by]);
  else await query(sql, [tenantId, metric, by]);
}

export async function monthToDate(tenantId: string, metric: Metric, db?: Runner): Promise<number> {
  const sql = `select coalesce(sum(count), 0)::bigint as n from public.vf_usage
               where tenant_id = $1 and metric = $2
                 and day >= date_trunc('month', now() at time zone 'utc')::date`;
  const res = db ? await db.query<{ n: string }>(sql, [tenantId, metric]) : await query<{ n: string }>(sql, [tenantId, metric]);
  return Number(res.rows[0].n);
}

export interface QuotaStatus {
  plan: string;
  period: string; // YYYY-MM (UTC)
  used: number;
  included: number | null;
  remaining: number | null;
  overage: number;
}

export function currentPeriod(): string {
  return new Date().toISOString().slice(0, 7);
}

export function quotaStatus(plan: Plan, used: number): QuotaStatus {
  const included = plan.monthlyEntries;
  return {
    plan: plan.id,
    period: currentPeriod(),
    used,
    included,
    remaining: included === null ? null : Math.max(0, included - used),
    overage: included === null ? 0 : Math.max(0, used - included),
  };
}

/**
 * Called inside the append transaction, after the tenant's append lock is held,
 * so the check-then-increment is exact even under concurrency.
 */
export async function chargeEntry(db: Runner, tenantId: string, planId: string): Promise<QuotaStatus> {
  const plan = planFor(planId);
  const used = await monthToDate(tenantId, "entries", db);
  if (plan.monthlyEntries !== null && !plan.allowOverage && used >= plan.monthlyEntries) {
    throw new InputError(
      `Monthly limit reached: ${plan.monthlyEntries.toLocaleString("en-US")} decisions on the ${plan.label} plan. Upgrade to keep recording.`,
      402
    );
  }
  await incrementUsage(tenantId, "entries", 1, db);
  return quotaStatus(plan, used + 1);
}

export interface UsageReport {
  plan: Plan;
  quota: QuotaStatus;
  api_calls_this_month: number;
  daily: { day: string; entries: number; api_calls: number }[];
}

export async function usageReport(tenantId: string, planId: string, days = 30): Promise<UsageReport> {
  const plan = planFor(planId);
  const [entries, apiCalls, daily] = await Promise.all([
    monthToDate(tenantId, "entries"),
    monthToDate(tenantId, "api_calls"),
    query<{ day: string; entries: string; api_calls: string }>(
      `select to_char(day, 'YYYY-MM-DD') as day,
              coalesce(sum(count) filter (where metric = 'entries'), 0)::bigint as entries,
              coalesce(sum(count) filter (where metric = 'api_calls'), 0)::bigint as api_calls
       from public.vf_usage
       where tenant_id = $1 and day > (now() at time zone 'utc')::date - $2::int
       group by day order by day asc`,
      [tenantId, days]
    ),
  ]);
  return {
    plan,
    quota: quotaStatus(plan, entries),
    api_calls_this_month: apiCalls,
    daily: daily.rows.map((r) => ({ day: r.day, entries: Number(r.entries), api_calls: Number(r.api_calls) })),
  };
}
