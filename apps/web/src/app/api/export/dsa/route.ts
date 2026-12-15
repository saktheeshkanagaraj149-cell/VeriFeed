import { NextResponse } from "next/server";
import { getCheckpointSigner, getLogSnapshot } from "@/lib/log-store";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const snapshot = await getLogSnapshot({
      action_type: searchParams.get("action_type"),
      actor_type: searchParams.get("actor_type"),
      limit: 200,
    });

    const signer = getCheckpointSigner();
    const checkpointSignature = signer.sign_checkpoint(snapshot.merkle_root);

    const payload = {
      schema: "verifeed.eu-dsa-transparency-export.v1",
      regulation: "EU Digital Services Act (Art. 17 & Art. 24a Statement of Reasons)",
      exported_at: new Date().toISOString(),
      persistence: snapshot.persistence,
      checkpoint: {
        tree_size: snapshot.tree_size,
        merkle_root: snapshot.merkle_root,
        checkpoint_sig: checkpointSignature,
      },
      statements_of_reasons: snapshot.records.map((record) => ({
        statement_id: record.entry.entry_id,
        merkle_index: record.merkle_index,
        timestamp: record.entry.timestamp,
        decision_category: record.entry.action_type,
        automated_decision_maker: record.entry.actor_type === "AI",
        actor_type: record.entry.actor_type,
        model_version: record.entry.model_version ?? null,
        policy_reason: record.entry.policy_reason ?? "Not specified",
        content_commitment_sha256: record.entry.content_commitment,
        prev_hash: record.entry.prev_hash,
        reviewer_ref: record.user_email ?? null,
      })),
    };

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="verifeed-dsa-export-tree-${snapshot.tree_size}.json"`,
      },
    });
  } catch (error) {
    console.error("Error generating DSA export:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Export failed",
      },
      { status: 500 }
    );
  }
}
