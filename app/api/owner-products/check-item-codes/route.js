import { NextResponse } from "next/server";
import dbConnect from "@/lib/db";
import OwnerProduct from "@/models/OwnerProduct";
import {
  isUniletProductAvailabilityShowEnabled,
  isUniletProductCardHideAvailabilityShowEnabled,
} from "@/lib/runtimeEnv";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function normalizeCodes(input) {
  const list = Array.isArray(input) ? input : [];
  const cleaned = list
    .map((c) => String(c || "").trim())
    .filter(Boolean);
  return [...new Set(cleaned)];
}

/**
 * POST { codes: string[] }
 * Returns { enabled, exists: { [code]: boolean } }
 * Matches OwnerProduct.product_item_code (active Unilet rows).
 */
export async function POST(req) {
  try {
    const showEnabled = isUniletProductAvailabilityShowEnabled();
    const hideEnabled = isUniletProductCardHideAvailabilityShowEnabled();
    const enabled = showEnabled || hideEnabled;
    if (!enabled) {
      return NextResponse.json(
        { success: true, enabled: false, exists: {} },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const body = await req.json().catch(() => ({}));
    const codes = normalizeCodes(body?.codes);
    if (!codes.length) {
      return NextResponse.json(
        { success: true, enabled: true, exists: {} },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    await dbConnect();

    const escapeRegex = (value) =>
      String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const owners = await OwnerProduct.find({
      owner_id: { $regex: /^unilet$/i },
      is_active: true,
      $or: codes.map((code) => ({
        product_item_code: new RegExp(`^${escapeRegex(code)}$`, "i"),
      })),
    })
      .select("product_item_code")
      .lean();

    const foundLower = new Set(
      owners
        .map((o) => String(o.product_item_code || "").trim().toLowerCase())
        .filter(Boolean)
    );

    const exists = {};
    for (const code of codes) {
      exists[code] = foundLower.has(code.toLowerCase());
    }

    return NextResponse.json(
      { success: true, enabled: true, exists },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        enabled: false,
        exists: {},
        error: error?.message || "Failed",
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
