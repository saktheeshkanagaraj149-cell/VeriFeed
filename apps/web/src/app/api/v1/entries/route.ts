import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http";
import { InputError } from "@/lib/errors";
import { appendEntry, getLogSnapshot } from "@/lib/log-store";
import { authenticateApiKey, requireScope } from "@/lib/tenants";

async function caller(request: Request) {
  const c = await authenticateApiKey(request.headers);
  if (!c) throw new InputError("Missing API key. Send: Authorization: Bearer vf_live_...", 401);
  return c;
}

/** Record a decision. Returns a signed receipt. */
export async function POST(request: Request) {
  try {
    const c = await caller(request);
    requireScope(c, "append");
    const body = await request.json();
    const { receipt, usage } = await appendEntry(c.tenant, body ?? {}, `key:${c.keyId}`);
    return NextResponse.json({ success: true, log: c.tenant.slug, receipt, usage }, { status: 201, headers: c.headers });
  } catch (error) {
    return errorResponse(error, "Recording the entry");
  }
}

/** List recent entries in the caller's log. */
export async function GET(request: Request) {
  try {
    const c = await caller(request);
    requireScope(c, "read");
    const { searchParams } = new URL(request.url);
    const limit = Number(searchParams.get("limit"));
    const snapshot = await getLogSnapshot(c.tenant, {
      action_type: searchParams.get("action_type"),
      actor_type: searchParams.get("actor_type"),
      q: searchParams.get("q"),
      limit: Number.isFinite(limit) && limit > 0 ? limit : undefined,
    });
    return NextResponse.json({ success: true, ...snapshot }, { headers: c.headers });
  } catch (error) {
    return errorResponse(error, "Listing entries");
  }
}
