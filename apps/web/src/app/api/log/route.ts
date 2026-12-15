import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { appendLogEntry, getLogSnapshot } from "@/lib/log-store";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const action_type = searchParams.get("action_type");
    const actor_type = searchParams.get("actor_type");
    const q = searchParams.get("q");
    const limitParam = searchParams.get("limit");
    const limit = limitParam ? Number(limitParam) : undefined;

    const snapshot = await getLogSnapshot({
      action_type,
      actor_type,
      q,
      limit: Number.isFinite(limit) ? limit : undefined,
    });

    return NextResponse.json({
      success: true,
      persistence: snapshot.persistence,
      tree_size: snapshot.tree_size,
      merkle_root: snapshot.merkle_root,
      public_key: snapshot.public_key,
      entry_count: snapshot.tree_size,
      total_matching: snapshot.total_matching,
      records: snapshot.records,
      entries: snapshot.entries,
    });
  } catch (error) {
    console.error("Error reading log:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to load log",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session?.user) {
      return NextResponse.json(
        { success: false, error: "Unauthenticated. Please sign in first." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { record, persistence } = await appendLogEntry(
      {
        entry_id: body.entry_id,
        action_type: body.action_type,
        actor_type: body.actor_type,
        policy_reason: body.policy_reason,
        model_version: body.model_version,
        admin_signatures: body.admin_signatures,
      },
      session.user.email || session.user.name || null
    );

    return NextResponse.json({
      success: true,
      persistence,
      entry_id: record.entry.entry_id,
      merkle_index: record.merkle_index,
      commitment: record.entry.content_commitment,
      checkpoint_sig: record.checkpoint_sig,
      merkle_root: record.merkle_root,
      tree_size: record.tree_size,
      user: session.user.email,
      entry: record.entry,
    });
  } catch (error) {
    console.error("Error creating log entry:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
