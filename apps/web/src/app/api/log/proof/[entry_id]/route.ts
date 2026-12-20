import { NextResponse } from "next/server";
import { getEntryProof } from "@/lib/log-store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ entry_id: string }> }
) {
  try {
    const { entry_id } = await context.params;
    const proof = await getEntryProof(entry_id);

    if (!proof) {
      return NextResponse.json(
        { success: false, error: `No ModReceipt found for entry_id: ${entry_id}` },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      ...proof,
    });
  } catch (error) {
    console.error("Error computing inclusion proof:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Proof lookup failed",
      },
      { status: 500 }
    );
  }
}
