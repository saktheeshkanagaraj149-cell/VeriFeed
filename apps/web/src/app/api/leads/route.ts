import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http";
import { clientIp, enforceRateLimit } from "@/lib/limits";
import { InputError, addLead } from "@/lib/log-store";

function text(value: unknown, field: string, max: number, fallback = ""): string {
  const v = typeof value === "string" ? value.trim() : fallback;
  if (v.length > max) throw new InputError(`${field} must be at most ${max} characters`);
  return v;
}

export async function POST(request: Request) {
  try {
    await enforceRateLimit(`ip:${clientIp(request.headers)}:leads`, 5, 3600);
    const body = await request.json();
    const name = text(body?.name, "name", 120);
    const email = text(body?.email, "email", 254);
    const company = text(body?.company, "company", 160);
    const plan_tier = text(body?.plan_tier, "plan_tier", 40, "Growth") || "Growth";
    const monthly_volume = text(body?.monthly_volume, "monthly_volume", 60, "100k - 500k") || "100k - 500k";
    const use_case = text(body?.use_case, "use_case", 2000) || null;

    if (!name || !email || !company) {
      throw new InputError("Name, work email, and company name are required.");
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new InputError("Please enter a valid email address.");
    }

    const lead_id = `lead_${crypto.randomUUID().slice(0, 8)}`;
    await addLead({ lead_id, name, email, company, plan_tier, monthly_volume, use_case });

    return NextResponse.json({
      success: true,
      lead_id,
      persistence: "postgres",
      message: `Pilot request recorded for ${company} (${plan_tier}).`,
    });
  } catch (error) {
    return errorResponse(error, "Submitting the pilot request");
  }
}
