import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http";
import { InputError } from "@/lib/errors";
import { getConsistency } from "@/lib/log-store";
import { enforcePublicRateLimit } from "@/lib/limits";
import { getTenantBySlug } from "@/lib/tenants";

/**
 * Public: proof that the log at size `from` is a prefix of the latest checkpoint.
 * Auditors call this periodically to detect rewritten history.
 */
export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    await enforcePublicRateLimit(request, "consistency");
    const { slug } = await context.params;
    const tenant = await getTenantBySlug(slug);
    if (!tenant) throw new InputError("Log not found.", 404);
    const from = Number(new URL(request.url).searchParams.get("from"));
    if (!Number.isInteger(from) || from < 1) throw new InputError("Query parameter `from` must be a positive integer.");
    return NextResponse.json({ success: true, log: tenant.slug, ...(await getConsistency(tenant, from)) });
  } catch (error) {
    return errorResponse(error, "Building the consistency proof");
  }
}
