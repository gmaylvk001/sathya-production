import { NextResponse } from "next/server";
import {
  isUniletProductAvailabilityShowEnabled,
  isUniletProductCardHideAvailabilityShowEnabled,
} from "@/lib/runtimeEnv";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** Runtime On/Off flags for collection Karnataka availability (reads .env from disk). */
export async function GET() {
  try {
    const enabled = isUniletProductAvailabilityShowEnabled();
    const hideUnavailable = isUniletProductCardHideAvailabilityShowEnabled();
    return NextResponse.json(
      { success: true, enabled, hideUnavailable },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        enabled: false,
        hideUnavailable: false,
        error: error?.message || "Failed",
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
