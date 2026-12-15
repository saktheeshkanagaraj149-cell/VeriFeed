import { NextResponse } from "next/server";
import { withDb } from "@/lib/db";

const globalForLeads = globalThis as unknown as {
  __verifeedLeads?: Array<{
    lead_id: string;
    name: string;
    email: string;
    company: string;
    plan_tier: string;
    monthly_volume: string;
    use_case: string | null;
    created_at: string;
  }>;
};

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const email = typeof body?.email === "string" ? body.email.trim() : "";
    const company = typeof body?.company === "string" ? body.company.trim() : "";
    const plan_tier =
      typeof body?.plan_tier === "string" ? body.plan_tier.trim() : "Growth";
    const monthly_volume =
      typeof body?.monthly_volume === "string"
        ? body.monthly_volume.trim()
        : "100k - 500k";
    const use_case =
      typeof body?.use_case === "string" && body.use_case.trim()
        ? body.use_case.trim()
        : null;

    if (!name || !email || !company) {
      return NextResponse.json(
        {
          success: false,
          error: "Name, work email, and company name are required.",
        },
        { status: 400 }
      );
    }

    if (!email.includes("@")) {
      return NextResponse.json(
        { success: false, error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const lead_id = `lead_${crypto.randomUUID().slice(0, 8)}`;

    const dbRes = await withDb(async (pool) => {
      await pool.query(
        `
        insert into public.sales_leads (
          lead_id,
          name,
          email,
          company,
          plan_tier,
          monthly_volume,
          use_case
        ) values ($1, $2, $3, $4, $5, $6, $7)
        `,
        [lead_id, name, email, company, plan_tier, monthly_volume, use_case]
      );
    });

    if (!dbRes.ok) {
      if (!globalForLeads.__verifeedLeads) {
        globalForLeads.__verifeedLeads = [];
      }
      globalForLeads.__verifeedLeads.push({
        lead_id,
        name,
        email,
        company,
        plan_tier,
        monthly_volume,
        use_case,
        created_at: new Date().toISOString(),
      });
    }

    return NextResponse.json({
      success: true,
      lead_id,
      persistence: dbRes.ok ? "postgres" : "memory",
      message: `Pilot request recorded for ${company} (${plan_tier}).`,
    });
  } catch (error) {
    console.error("Error submitting sales lead:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to submit request",
      },
      { status: 500 }
    );
  }
}
