import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http";
import { getEntryProof } from "@/lib/log-store";
import { enforcePublicRateLimit } from "@/lib/limits";
import { getDemoTenant } from "@/lib/tenants";

export async function GET(request: Request, context: { params: Promise<{ entry_id: string }> }) {
  try {
    await enforcePublicRateLimit(request, "proof");
    const { entry_id } = await context.params;
    const proof = await getEntryProof(await getDemoTenant(), entry_id);
    if (!proof) {
      return NextResponse.json({ success: false, error: `No receipt found for entry_id: ${entry_id}` }, { status: 404 });
    }
    return NextResponse.json({ success: true, mode: "live_lookup", ...proof });
  } catch (error) {
    return errorResponse(error, "Building the proof");
  }
}
