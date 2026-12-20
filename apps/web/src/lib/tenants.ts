import { createHash, randomBytes } from "node:crypto";
import { logOrigin } from "@/lib/config";
import { query } from "@/lib/db";
import { InputError } from "@/lib/errors";
import { enforceRateLimit, incrementUsage, planFor } from "@/lib/limits";

export interface Tenant {
  id: string;
  slug: string;
  name: string;
  owner_user_id: string | null;
  is_public: boolean;
  plan: string;
}

export const API_SCOPES = ["append", "read"] as const;
export type ApiScope = (typeof API_SCOPES)[number];

export const DEMO_TENANT_ID = "demo";

/** Origin bound into checkpoints. The demo log keeps the original origin so old checkpoints stay valid. */
export function originFor(tenant: Pick<Tenant, "id" | "slug">): string {
  return tenant.id === DEMO_TENANT_ID ? logOrigin() : `${logOrigin()}/${tenant.slug}`;
}

const TENANT_COLS = "id, slug, name, owner_user_id, is_public, plan";

export async function getTenantBySlug(slug: string): Promise<Tenant | null> {
  const res = await query<Tenant & Record<string, unknown>>(`select ${TENANT_COLS} from public.vf_tenants where slug = $1`, [slug]);
  return res.rows[0] ?? null;
}

export async function getTenantById(id: string): Promise<Tenant | null> {
  const res = await query<Tenant & Record<string, unknown>>(`select ${TENANT_COLS} from public.vf_tenants where id = $1`, [id]);
  return res.rows[0] ?? null;
}

export async function getTenantByOrigin(origin: string): Promise<Tenant | null> {
  if (origin === logOrigin()) return getTenantById(DEMO_TENANT_ID);
  const prefix = `${logOrigin()}/`;
  return origin.startsWith(prefix) ? getTenantBySlug(origin.slice(prefix.length)) : null;
}

export async function listTenantsForUser(userId: string): Promise<Tenant[]> {
  const res = await query<Tenant & Record<string, unknown>>(
    `select ${TENANT_COLS} from public.vf_tenants where owner_user_id = $1 order by created_at asc`,
    [userId]
  );
  return res.rows;
}

export async function createTenant(userId: string, nameInput: unknown, slugInput: unknown): Promise<Tenant> {
  const name = typeof nameInput === "string" ? nameInput.trim() : "";
  if (!name || name.length > 80) throw new InputError("Name is required (max 80 characters).");
  const slug =
    typeof slugInput === "string" && slugInput.trim()
      ? slugInput.trim().toLowerCase()
      : name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  if (!/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(slug) || slug === DEMO_TENANT_ID) {
    throw new InputError("Slug must be 3-40 characters: lowercase letters, digits and hyphens.");
  }
  const owned = await listTenantsForUser(userId);
  if (owned.length >= 5) throw new InputError("Limit of 5 logs per account for now.");

  const id = `t_${randomBytes(8).toString("hex")}`;
  try {
    await query(
      `insert into public.vf_tenants (id, slug, name, owner_user_id, is_public, plan) values ($1,$2,$3,$4,false,'free')`,
      [id, slug, name, userId]
    );
  } catch (err) {
    if ((err as { code?: string }).code === "23505") throw new InputError(`Slug "${slug}" is taken.`, 409);
    throw err;
  }
  return { id, slug, name, owner_user_id: userId, is_public: false, plan: "free" };
}

/** Tenant the user owns, or a 404-style error (no information about other tenants). */
export async function requireOwnedTenant(userId: string, slug: string): Promise<Tenant> {
  const tenant = await getTenantBySlug(slug);
  if (!tenant || tenant.owner_user_id !== userId) throw new InputError("Log not found.", 404);
  return tenant;
}

// ---------------------------------------------------------------------------
// API keys
// ---------------------------------------------------------------------------

function hashKey(key: string): string {
  return createHash("sha256").update(key, "utf8").digest("hex");
}

export interface ApiKeyInfo {
  id: string;
  name: string;
  prefix: string;
  scopes: ApiScope[];
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
}

export async function createApiKey(tenant: Tenant, userId: string, nameInput: unknown, scopesInput: unknown) {
  const name = typeof nameInput === "string" && nameInput.trim() ? nameInput.trim().slice(0, 80) : "API key";
  const scopes = Array.isArray(scopesInput) && scopesInput.length ? scopesInput : ["append", "read"];
  if (!scopes.every((s) => (API_SCOPES as readonly string[]).includes(s))) {
    throw new InputError(`Scopes must be from: ${API_SCOPES.join(", ")}`);
  }
  const active = await query<{ n: number }>(
    "select count(*)::int as n from public.vf_api_keys where tenant_id = $1 and revoked_at is null",
    [tenant.id]
  );
  if (active.rows[0].n >= 20) throw new InputError("Limit of 20 active keys per log.");

  const secret = `vf_live_${randomBytes(32).toString("base64url")}`;
  const id = `key_${randomBytes(6).toString("hex")}`;
  const prefix = secret.slice(0, 14);
  await query(
    `insert into public.vf_api_keys (id, tenant_id, name, prefix, key_hash, scopes, created_by)
     values ($1,$2,$3,$4,$5,$6,$7)`,
    [id, tenant.id, name, prefix, hashKey(secret), scopes, userId]
  );
  return { id, name, prefix, scopes, key: secret };
}

export async function listApiKeys(tenantId: string): Promise<ApiKeyInfo[]> {
  const res = await query<ApiKeyInfo & Record<string, unknown>>(
    `select id, name, prefix, scopes, created_at, last_used_at, revoked_at
     from public.vf_api_keys where tenant_id = $1 order by created_at desc`,
    [tenantId]
  );
  return res.rows;
}

export async function revokeApiKey(tenantId: string, keyId: string): Promise<boolean> {
  const res = await query(
    "update public.vf_api_keys set revoked_at = now() where id = $1 and tenant_id = $2 and revoked_at is null",
    [keyId, tenantId]
  );
  return (res.rowCount ?? 0) > 0;
}

export interface ApiCaller {
  tenant: Tenant;
  keyId: string;
  scopes: ApiScope[];
  /** Rate-limit headers to attach to the response. */
  headers: Record<string, string>;
}

/** Resolve `Authorization: Bearer vf_live_...`. Returns null if absent; throws 401 if invalid. */
export async function authenticateApiKey(headers: Headers): Promise<ApiCaller | null> {
  const header = headers.get("authorization");
  if (!header) return null;
  const match = /^Bearer\s+(vf_live_[A-Za-z0-9_-]{20,})$/.exec(header.trim());
  if (!match) throw new InputError("Invalid Authorization header. Use: Bearer vf_live_...", 401);

  const res = await query<{ id: string; tenant_id: string; scopes: ApiScope[] }>(
    `update public.vf_api_keys set last_used_at = now()
     where key_hash = $1 and revoked_at is null
     returning id, tenant_id, scopes`,
    [hashKey(match[1])]
  );
  const row = res.rows[0];
  if (!row) throw new InputError("API key is invalid or revoked.", 401);
  const tenant = await getTenantById(row.tenant_id);
  if (!tenant) throw new InputError("API key is invalid or revoked.", 401);

  const rateHeaders = await enforceRateLimit(`key:${row.id}`, planFor(tenant.plan).requestsPerMinute);
  await incrementUsage(tenant.id, "api_calls");
  return { tenant, keyId: row.id, scopes: row.scopes, headers: rateHeaders };
}

export function requireScope(caller: ApiCaller, scope: ApiScope): void {
  if (!caller.scopes.includes(scope)) throw new InputError(`This API key lacks the "${scope}" scope.`, 403);
}

export async function getDemoTenant(): Promise<Tenant> {
  const t = await getTenantById(DEMO_TENANT_ID);
  if (!t) throw new Error("Demo tenant missing");
  return t;
}
