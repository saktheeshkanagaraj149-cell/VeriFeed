import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { appendEntry, getLogSnapshot } from "@/lib/log-store";
import { getDemoTenant } from "@/lib/tenants";
import { DEMO_WRITES_PER_MINUTE, enforcePublicRateLimit, enforceRateLimit } from "@/lib/limits";

export async function GET(request: Request) {
  try {
    await enforcePublicRateLimit(request, "log");
    const { searchParams } = new URL(request.url);
    const limit = Number(searchParams.get("limit"));
    const snapshot = await getLogSnapshot(await getDemoTenant(), {
      action_type: searchParams.get("action_type"),
      actor_type: searchParams.get("actor_type"),
      q: searchParams.get("q"),
      limit: Number.isFinite(limit) && limit > 0 ? limit : undefined,
    });
    return NextResponse.json({ success: true, persistence: "postgres", entry_count: snapshot.tree_size, ...snapshot });
  } catch (error) {
    return errorResponse(error, "Loading the log");
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser(await headers());
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthenticated. Please sign in first." }, { status: 401 });
    }
    await enforceRateLimit(`user:${user.id}:demo-append`, DEMO_WRITES_PER_MINUTE);
    const body = await request.json();
    const { receipt } = await appendEntry(await getDemoTenant(), body ?? {}, `user:${user.id}`);
    return NextResponse.json({
      success: true,
      persistence: "postgres",
      entry_id: receipt.entry.entry_id,
      merkle_index: receipt.leaf_index,
      commitment: receipt.entry.content_commitment,
      merkle_root: receipt.checkpoint.root_hash,
      tree_size: receipt.checkpoint.tree_size,
      entry: receipt.entry,
      checkpoint: receipt.checkpoint,
      receipt,
    });
  } catch (error) {
    return errorResponse(error, "Creating the log entry");
  }
}
