import { NextResponse } from "next/server";
import { InputError } from "@/lib/errors";
import { errorResponse } from "@/lib/http";
import { usageReport } from "@/lib/limits";
import { authenticateApiKey, requireScope } from "@/lib/tenants";

/** Plan, month-to-date usage and the last 30 days, for the caller's log. */
export async function GET(request: Request) {
  try {
    const c = await authenticateApiKey(request.headers);
    if (!c) throw new InputError("Missing API key. Send: Authorization: Bearer vf_live_...", 401);
    requireScope(c, "read");
    const report = await usageReport(c.tenant.id, c.tenant.plan);
    return NextResponse.json(
      {
        success: true,
        log: c.tenant.slug,
        plan: { id: report.plan.id, label: report.plan.label, requests_per_minute: report.plan.requestsPerMinute },
        quota: report.quota,
        api_calls_this_month: report.api_calls_this_month,
        daily: report.daily,
      },
      { headers: c.headers }
    );
  } catch (error) {
    return errorResponse(error, "Loading usage");
  }
}
