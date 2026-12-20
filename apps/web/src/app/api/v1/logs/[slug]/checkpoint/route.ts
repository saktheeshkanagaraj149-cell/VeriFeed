import { NextResponse } from "next/server";
import { trustedPublicKeys } from "@/lib/config";
import { errorResponse } from "@/lib/http";
import { InputError } from "@/lib/errors";
import { latestCheckpoint } from "@/lib/log-store";
import { enforcePublicRateLimit } from "@/lib/limits";
import { getTenantBySlug, originFor } from "@/lib/tenants";

/** Public: latest signed checkpoint of a log (sizes and roots only, no entry data). */
export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    await enforcePublicRateLimit(request, "checkpoint");
    const { slug } = await context.params;
    const tenant = await getTenantBySlug(slug);
    if (!tenant) throw new InputError("Log not found.", 404);
    return NextResponse.json({
      success: true,
      log: tenant.slug,
      origin: originFor(tenant),
      checkpoint: await latestCheckpoint(tenant.id),
      trusted_public_keys: trustedPublicKeys(),
    });
  } catch (error) {
    return errorResponse(error, "Loading the checkpoint");
  }
}
