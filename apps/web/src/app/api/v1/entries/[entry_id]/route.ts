import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http";
import { InputError } from "@/lib/errors";
import { getEntryProof } from "@/lib/log-store";
import { authenticateApiKey, requireScope } from "@/lib/tenants";

/** Fresh receipt for an entry, plus live inclusion and consistency checks. */
export async function GET(request: Request, context: { params: Promise<{ entry_id: string }> }) {
  try {
    const c = await authenticateApiKey(request.headers);
    if (!c) throw new InputError("Missing API key. Send: Authorization: Bearer vf_live_...", 401);
    requireScope(c, "read");
    const { entry_id } = await context.params;
    const proof = await getEntryProof(c.tenant, entry_id);
    if (!proof) throw new InputError(`No entry ${entry_id} in this log.`, 404);
    return NextResponse.json({ success: true, log: c.tenant.slug, ...proof }, { headers: c.headers });
  } catch (error) {
    return errorResponse(error, "Loading the entry");
  }
}
