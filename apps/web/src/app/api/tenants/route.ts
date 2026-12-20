import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { InputError } from "@/lib/errors";
import { errorResponse } from "@/lib/http";
import { usageReport } from "@/lib/limits";
import { createTenant, listApiKeys, listTenantsForUser, originFor } from "@/lib/tenants";

async function requireUser() {
  const user = await getSessionUser(await headers());
  if (!user) throw new InputError("Please sign in first.", 401);
  return user;
}

export async function GET() {
  try {
    const user = await requireUser();
    const tenants = await listTenantsForUser(user.id);
    const logs = await Promise.all(
      tenants.map(async (t) => {
        const usage = await usageReport(t.id, t.plan);
        return {
          slug: t.slug,
          name: t.name,
          origin: originFor(t),
          keys: await listApiKeys(t.id),
          plan: { id: usage.plan.id, label: usage.plan.label, requests_per_minute: usage.plan.requestsPerMinute },
          quota: usage.quota,
          api_calls_this_month: usage.api_calls_this_month,
          daily: usage.daily,
        };
      })
    );
    return NextResponse.json({ success: true, logs });
  } catch (error) {
    return errorResponse(error, "Loading your logs");
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const t = await createTenant(user.id, body?.name, body?.slug);
    return NextResponse.json({ success: true, log: { slug: t.slug, name: t.name, origin: originFor(t), keys: [] } }, { status: 201 });
  } catch (error) {
    return errorResponse(error, "Creating the log");
  }
}
