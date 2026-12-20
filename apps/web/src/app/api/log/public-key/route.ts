import { NextResponse } from "next/server";
import { getSigner, logOrigin, trustedPublicKeys } from "@/lib/config";
import { errorResponse } from "@/lib/http";

/** The keys auditors should pin to verify receipts offline. */
export async function GET() {
  try {
    const signer = getSigner();
    return NextResponse.json({
      success: true,
      origin: logOrigin(),
      algorithm: "Ed25519",
      current: { key_id: signer.keyId, public_key: signer.publicKey },
      trusted_public_keys: trustedPublicKeys(),
    });
  } catch (error) {
    return errorResponse(error, "Reading the public key");
  }
}
