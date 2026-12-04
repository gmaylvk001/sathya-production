import { NextResponse } from "next/server";
import dbConnect from "@/lib/db";
import RazorpayCategoryOffer from "@/models/RazorpayCategoryOffer";
import {
  fetchRazorpayOffers,
  normalizeMappingCategories,
  resolveRazorpayOfferForCart,
} from "@/lib/razorpayCategoryOffers";

export const dynamic = "force-dynamic";

function parseCategories(body) {
  if (Array.isArray(body.categories)) {
    return body.categories.map((c) => String(c || "").trim()).filter(Boolean);
  }
  if (typeof body.categories === "string") {
    return body.categories
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (body.category) return [String(body.category).trim()].filter(Boolean);
  return [];
}

/**
 * GET /api/razorpay-category-offers
 * Default: Razorpay offers + category mappings (offer id kept server-side only in responses for save).
 */
export async function GET(req) {
  try {
    await dbConnect();
    const { searchParams } = new URL(req.url);

    if (searchParams.get("resolve") === "1") {
      const amount = searchParams.get("amount");
      const productIds = String(searchParams.get("productIds") || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const categories = String(searchParams.get("categories") || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const result = await resolveRazorpayOfferForCart({
        productIds,
        categoryHints: categories,
        amountRupees: amount != null && amount !== "" ? Number(amount) : null,
      });
      return NextResponse.json({ success: true, ...result });
    }

    if (searchParams.get("mappings") === "1") {
      const data = await RazorpayCategoryOffer.find({}).sort({ updatedAt: -1 }).lean();
      return NextResponse.json({ success: true, data });
    }

    const status = searchParams.get("status") || "active";
    const [offers, mappings] = await Promise.all([
      fetchRazorpayOffers({ status, count: 100 }),
      RazorpayCategoryOffer.find({}).lean(),
    ]);

    const byOfferId = new Map(mappings.map((m) => [m.razorpay_offer_id, m]));

    const data = offers.map((o) => {
      const map = byOfferId.get(o.id);
      const categories = normalizeMappingCategories(map || {});
      return {
        id: o.id, // needed for save payload; not shown in admin UI
        name: o.name,
        status: o.status,
        starts_at: o.starts_at,
        ends_at: o.ends_at,
        payment_method: o.payment_method,
        categories,
        category: categories[0] || "",
        mapping_id: map?._id ? String(map._id) : null,
      };
    });

    return NextResponse.json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("GET /api/razorpay-category-offers:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load Razorpay offers" },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/razorpay-category-offers
 * Body: { razorpay_offer_id, categories: string[], razorpay_title? }
 * Empty categories clears mapping.
 */
export async function PUT(req) {
  try {
    await dbConnect();
    const body = await req.json();
    const offerId = String(body.razorpay_offer_id || "").trim();
    const categories = Array.from(new Set(parseCategories(body)));
    const title = String(body.razorpay_title || body.title || "").trim();

    if (!offerId || !/^offer_[A-Za-z0-9]+$/.test(offerId)) {
      return NextResponse.json(
        { success: false, error: "Valid razorpay_offer_id is required" },
        { status: 400 }
      );
    }

    if (!categories.length) {
      await RazorpayCategoryOffer.deleteOne({ razorpay_offer_id: offerId });
      return NextResponse.json({
        success: true,
        cleared: true,
        razorpay_offer_id: offerId,
      });
    }

    // Use document save so the categories[] array is persisted reliably
    // (findOneAndUpdate can skip array fields on hot-reloaded schemas).
    let doc = await RazorpayCategoryOffer.findOne({ razorpay_offer_id: offerId });
    if (!doc) {
      doc = new RazorpayCategoryOffer({ razorpay_offer_id: offerId });
    }
    doc.categories = categories;
    doc.category = categories[0] || "";
    doc.razorpay_title = title;
    doc.markModified("categories");
    await doc.save();

    return NextResponse.json({
      success: true,
      data: {
        ...doc.toObject(),
        categories: doc.categories || categories,
      },
    });
  } catch (error) {
    console.error("PUT /api/razorpay-category-offers:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to save category mapping" },
      { status: 400 }
    );
  }
}
