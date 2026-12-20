import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { InputError } from "@/lib/errors";
import { errorResponse } from "@/lib/http";
import { requireOwnedTenant, revokeApiKey } from "@/lib/tenants";

export async function DELETE(_request: Request, context: { params: Promise<{ slug: string; keyId: string }> }) {
  try {
    const user = await getSessionUser(await headers());
    if (!user) throw new InputError("Please sign in first.", 401);
    const { slug, keyId } = await context.params;
    const tenant = await requireOwnedTenant(user.id, slug);
    if (!(await revokeApiKey(tenant.id, keyId))) throw new InputError("Key not found or already revoked.", 404);
    return NextResponse.json({ success: true, revoked: keyId });
  } catch (error) {
    return errorResponse(error, "Revoking the API key");
  }
}
