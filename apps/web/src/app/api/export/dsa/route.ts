import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http";
import { getLogSnapshot } from "@/lib/log-store";
import { authenticateApiKey, getDemoTenant, requireScope } from "@/lib/tenants";
import { enforcePublicRateLimit } from "@/lib/limits";

/**
 * Statement-of-reasons style export anchored to the latest signed checkpoint.
 * Note: this is an audit aid, not the EU DSA Transparency Database submission format.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    // With an API key: that customer's log. Without: the public demo log.
    const caller = await authenticateApiKey(request.headers);
    if (caller) requireScope(caller, "read");
    else await enforcePublicRateLimit(request, "export");
    const tenant = caller?.tenant ?? (await getDemoTenant());
    const snapshot = await getLogSnapshot(tenant, {
      action_type: searchParams.get("action_type"),
      actor_type: searchParams.get("actor_type"),
      limit: 200,
    });

    const payload = {
      schema: "verifeed.statement-of-reasons-export.v1",
      reference: "EU Digital Services Act Art. 17 (statement of reasons); see also Art. 24(5)",
      exported_at: new Date().toISOString(),
      checkpoint: snapshot.checkpoint,
      statements_of_reasons: snapshot.records.map(({ entry, merkle_index }) => ({
        statement_id: entry.entry_id,
        merkle_index,
        timestamp: entry.timestamp,
        decision_category: entry.action_type,
        automated_decision: entry.actor_type === "AI" || entry.actor_type === "Agent",
        actor_type: entry.actor_type,
        model_version: entry.model_version,
        policy_reason: entry.policy_reason ?? "Not specified",
        subject_ref: entry.subject_ref,
        content_commitment_sha256: entry.content_commitment,
        prev_hash: entry.prev_hash,
      })),
    };

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="verifeed-sor-export-tree-${snapshot.tree_size}.json"`,
      },
    });
  } catch (error) {
    return errorResponse(error, "Generating the export");
  }
}
