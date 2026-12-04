import { NextResponse } from "next/server";
import dbConnect from "@/lib/db";
import Bank from "@/models/Bank";

export const dynamic = "force-dynamic";

function escapeRegex(str) {
  return String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function deriveBankCode(name) {
  const words = String(name || "")
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return "BANK";
  const primary = words[0];
  if (primary.length >= 2) return primary.slice(0, 12);
  return words.join("").slice(0, 12) || "BANK";
}

/**
 * Admin API: Partner Banks
 * GET /api/banks  -> list active partner banks
 * POST /api/banks -> create (or safely return duplicate) partner bank
 */
export async function GET() {
  try {
    await dbConnect();
    const banks = await Bank.find({ isActive: true }).sort({ name: 1 }).lean();
    return NextResponse.json({ success: true, banks });
  } catch (error) {
    console.error("GET /api/banks error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch banks" },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    await dbConnect();
    const body = await request.json();

    const name = String(body?.name || "").trim().replace(/\s+/g, " ");
    const explicitCode = String(body?.code || "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 16);
    const logoUrl = String(body?.logoUrl || body?.logo || "").trim();

    if (name.length < 2 || name.length > 80) {
      return NextResponse.json(
        { success: false, error: "Please enter a valid bank name (2–80 characters)." },
        { status: 400 }
      );
    }

    // 1. Check case-insensitive name match
    const existingByName = await Bank.findOne({
      name: { $regex: new RegExp(`^${escapeRegex(name)}$`, "i") },
    });

    if (existingByName) {
      if (existingByName.isActive === false) {
        existingByName.isActive = true;
        existingByName.status = "ACTIVE";
        await existingByName.save();
      }
      return NextResponse.json({
        success: true,
        bank: existingByName.toObject(),
        existed: true,
      });
    }

    // 2. If user explicitly provided a code, return existing bank matching that code
    if (explicitCode) {
      const existingByCode = await Bank.findOne({
        $or: [{ code: explicitCode }, { shortCode: explicitCode }],
      });
      if (existingByCode) {
        if (existingByCode.isActive === false) {
          existingByCode.isActive = true;
          existingByCode.status = "ACTIVE";
          await existingByCode.save();
        }
        return NextResponse.json({
          success: true,
          bank: existingByCode.toObject(),
          existed: true,
        });
      }
    }

    // 3. Auto-derived code must avoid colliding with an unrelated bank
    let finalCode = explicitCode || deriveBankCode(name);
    if (!explicitCode) {
      const baseCode = finalCode;
      let suffix = 2;
      // Ensure unique auto-derived code
      while (
        await Bank.exists({
          $or: [{ code: finalCode }, { shortCode: finalCode }],
        })
      ) {
        finalCode = `${baseCode.slice(0, 10)}${suffix}`;
        suffix += 1;
      }
    }

    try {
      const created = await Bank.create({
        name,
        code: finalCode,
        shortCode: finalCode,
        logoUrl,
        logo: logoUrl,
        isActive: true,
        status: "ACTIVE",
      });

      return NextResponse.json(
        {
          success: true,
          bank: created.toObject(),
          existed: false,
        },
        { status: 201 }
      );
    } catch (createErr) {
      if (createErr?.code === 11000) {
        const dupBank = await Bank.findOne({
          $or: [
            { name: { $regex: new RegExp(`^${escapeRegex(name)}$`, "i") } },
            { code: finalCode },
          ],
        }).lean();
        if (dupBank) {
          return NextResponse.json({
            success: true,
            bank: dupBank,
            existed: true,
          });
        }
      }
      throw createErr;
    }
  } catch (error) {
    console.error("POST /api/banks error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to add partner bank" },
      { status: 500 }
    );
  }
}
