import { NextResponse } from "next/server";
import { ConfigError } from "@/lib/config";
import { InputError } from "@/lib/log-store";

/** Map errors to safe JSON responses; internal details go to the server log only. */
export function errorResponse(error: unknown, context: string) {
  if (error instanceof InputError) {
    return NextResponse.json({ success: false, error: error.message }, { status: error.status });
  }
  if (error instanceof SyntaxError) {
    return NextResponse.json({ success: false, error: "Request body must be valid JSON." }, { status: 400 });
  }
  console.error(`[verifeed] ${context}:`, error);
  const message =
    error instanceof ConfigError ? "Server is not configured: " + error.message : `${context} failed. Please try again.`;
  return NextResponse.json({ success: false, error: message }, { status: 500 });
}
