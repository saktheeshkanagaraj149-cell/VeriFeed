import { NextResponse } from "next/server";
import { getServerSession } from "better-auth/next-app-router";
import { TransparencyLog, LogEntry, ActionType, ActorType } from "@verifeed/core-api";
import { CheckpointSigner } from "@verifeed/core-api";

// In-memory transparency log instance
let log = new TransparencyLog();
const signer = new CheckpointSigner();

export const GET = async () => {
  const root = log.merkle_root();
  const size = log.tree_size();

  return NextResponse.json({
    success: true,
    tree_size: size,
    merkle_root: root,
    entry_count: size,
  });
};

export const POST = async (request: Request) => {
  try {
    // Check authentication
    const session = await getServerSession();

    if (!session?.user) {
      return NextResponse.json(
        { success: false, error: "Unauthenticated" },
        { status: 401 }
      );
    }

    const body = await request.json();

    const entry: LogEntry = {
      entry_id: body.entry_id || crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      action_type: body.action_type || ActionType.PostCreated,
      content_commitment: "",
      policy_reason: body.policy_reason,
      actor_type: body.actor_type || ActorType.AdminPanel,
      model_version: body.model_version,
      admin_signatures: body.admin_signatures || [],
      prev_hash: String(body.prev_hash),
    };

    const commitment = log.append(entry);

    // Sign the checkpoint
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
};