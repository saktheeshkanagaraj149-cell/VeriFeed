import { NextResponse } from "next/server";
import { getEntryProof, verifyExternalReceipt } from "@/lib/log-store";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    if (typeof body?.entry_id === "string" && !body.entry) {
      const proof = await getEntryProof(body.entry_id.trim());
      if (!proof) {
        return NextResponse.json(
          {
            success: false,
            error: `No ModReceipt found for entry_id: ${body.entry_id}`,
          },
          { status: 404 }
        );
      }
      return NextResponse.json({
        success: true,
        mode: "live_lookup",
        ...proof,
      });
    }

    if (body?.entry && body?.merkle_root && body?.checkpoint_sig) {
      const result = await verifyExternalReceipt({
        entry: body.entry,
        merkle_root: body.merkle_root,
        checkpoint_sig: body.checkpoint_sig,
      });

      return NextResponse.json({
        success: true,
        mode: "receipt_json",
        ...result,
      });
    }

    return NextResponse.json(
      {
        success: false,
        error:
          "Provide either { entry_id } or { entry, merkle_root, checkpoint_sig }.",
      },
      { status: 400 }
    );
  } catch (error) {
    console.error("Error verifying receipt:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Verification failed",
      },
      { status: 400 }
    );
  }
}
