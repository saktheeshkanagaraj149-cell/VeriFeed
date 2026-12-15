import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  ActionType,
  ActorType,
  CheckpointSigner,
  type LogEntry,
  TransparencyLog,
} from "@verifeed/core-api";

const globalForLog = globalThis as unknown as {
  __verifeedLog?: TransparencyLog;
  __verifeedSigner?: CheckpointSigner;
};

function getLog(): TransparencyLog {
  if (!globalForLog.__verifeedLog) {
    globalForLog.__verifeedLog = new TransparencyLog();
  }
  return globalForLog.__verifeedLog;
}

function getSigner(): CheckpointSigner {
  if (!globalForLog.__verifeedSigner) {
    globalForLog.__verifeedSigner = new CheckpointSigner();
  }
  return globalForLog.__verifeedSigner;
}

export async function GET() {
  const log = getLog();
  const root = log.merkle_root();
  const size = log.tree_size();

  return NextResponse.json({
    success: true,
    tree_size: size,
    merkle_root: root,
    entry_count: size,
    entries: log.get_entries(),
  });
}

export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session?.user) {
      return NextResponse.json(
        { success: false, error: "Unauthenticated" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const log = getLog();
    const signer = getSigner();

    const entry: LogEntry = {
      entry_id: body.entry_id || crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      action_type: body.action_type || ActionType.PostCreated,
      content_commitment: "",
      policy_reason: body.policy_reason ?? null,
      actor_type: body.actor_type || ActorType.AdminPanel,
      model_version: body.model_version ?? null,
      admin_signatures: Array.isArray(body.admin_signatures)
        ? body.admin_signatures
        : [],
      prev_hash: typeof body.prev_hash === "string" ? body.prev_hash : "",
    };

    const commitment = log.append(entry);
    const merkleRoot = log.merkle_root();
    const sig = signer.sign_checkpoint(merkleRoot);

    return NextResponse.json({
      success: true,
      entry_id: entry.entry_id,
      commitment,
      checkpoint_sig: sig,
      merkle_root: merkleRoot,
      tree_size: log.tree_size(),
      user: session.user.email,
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
