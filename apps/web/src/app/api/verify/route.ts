import { NextResponse } from "next/server";
import type { Receipt } from "@verifeed/core-api";
import { errorResponse } from "@/lib/http";
import { getEntryProof, verifyReceiptJson } from "@/lib/log-store";
import { enforcePublicRateLimit } from "@/lib/limits";
import { getDemoTenant } from "@/lib/tenants";

export async function POST(request: Request) {
  try {
    await enforcePublicRateLimit(request, "verify");
    const body = await request.json();

    if (typeof body?.entry_id === "string" && !body.entry && !body.receipt) {
      // Lookup by id is only for the public demo log; private logs verify via receipt JSON or the v1 API.
      const proof = await getEntryProof(await getDemoTenant(), body.entry_id.trim());
      if (!proof) {
        return NextResponse.json({ success: false, error: `No receipt found for entry_id: ${body.entry_id}` }, { status: 404 });
      }
      return NextResponse.json({ success: true, mode: "live_lookup", ...proof });
    }

    // Accept either a bare receipt or { receipt: {...} } (the POST /api/log response).
    const receipt = (body?.receipt ?? body) as Receipt;
    if (receipt?.entry && receipt?.checkpoint && Array.isArray(receipt?.inclusion_proof)) {
      const result = await verifyReceiptJson(receipt);
      return NextResponse.json({ success: true, mode: "receipt_json", ...result });
    }

    return NextResponse.json(
      { success: false, error: "Provide { entry_id } or a receipt { entry, leaf_index, inclusion_proof, checkpoint }." },
      { status: 400 }
    );
  } catch (error) {
    return errorResponse(error, "Verifying the receipt");
  }
}
