import { NextResponse } from "next/server";
import { isUniletProductAvailabilityShowEnabled } from "@/lib/runtimeEnv";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** Runtime On/Off for collection Karnataka availability (reads .env from disk). */
export async function GET() {
  try {
    const enabled = isUniletProductAvailabilityShowEnabled();
    return NextResponse.json(
      { success: true, enabled },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, enabled: false, error: error?.message || "Failed" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
