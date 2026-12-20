import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { InputError } from "@/lib/errors";
import { errorResponse } from "@/lib/http";
import { createApiKey, requireOwnedTenant } from "@/lib/tenants";

/** Create an API key. The secret is returned once and never stored. */
export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const user = await getSessionUser(await headers());
    if (!user) throw new InputError("Please sign in first.", 401);
    const { slug } = await context.params;
    const tenant = await requireOwnedTenant(user.id, slug);
    const body = await request.json().catch(() => ({}));
    const key = await createApiKey(tenant, user.id, body?.name, body?.scopes);
    return NextResponse.json({ success: true, ...key }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error, "Creating the API key");
  }
}
