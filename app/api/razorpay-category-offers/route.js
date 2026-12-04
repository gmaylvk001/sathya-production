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

    // Default to all statuses so expired/inactive offers still appear for mapping cleanup.
    // Admin can filter to "active" via query.
    const statusParam = searchParams.get("status");
    const status =
      statusParam === null || statusParam === undefined
        ? ""
        : String(statusParam);

    let offers = [];
    let allOffersForPresence = [];
    let fetchError = null;
    try {
      offers = await fetchRazorpayOffers({ status, count: 100 });
      // Presence check always uses unfiltered list so expired/disabled offers
      // are not wrongly treated as "missing" when admin filter is "active".
      allOffersForPresence =
        status === ""
          ? offers
          : await fetchRazorpayOffers({ status: "", count: 100 });
      // If "active" returns empty, fall back to full list for the table.
      if ((!offers || offers.length === 0) && status === "active") {
        if (allOffersForPresence.length) offers = allOffersForPresence;
      }
    } catch (err) {
      fetchError = err.message || "Razorpay fetch failed";
      console.error("Admin Razorpay offers fetch:", fetchError);
    }

    const presenceIds = new Set(
      (allOffersForPresence.length ? allOffersForPresence : offers).map((o) => o.id)
    );

    let mappings = await RazorpayCategoryOffer.find({}).lean();

    // Safe prune: only when Razorpay full-list fetch succeeded. If an offer_id
    // is gone from Razorpay (expired past retention / deleted), drop Mongo mapping.
    // Never prune on API failure — that would wipe valid mappings.
    let pruned = [];
    if (!fetchError) {
      const staleIds = mappings
        .map((m) => String(m.razorpay_offer_id || "").trim())
        .filter((id) => id && !presenceIds.has(id));
      if (staleIds.length) {
        await RazorpayCategoryOffer.deleteMany({
          razorpay_offer_id: { $in: staleIds },
        });
        pruned = staleIds;
        mappings = await RazorpayCategoryOffer.find({}).lean();
      }
    }

    const byOfferId = new Map(mappings.map((m) => [m.razorpay_offer_id, m]));

    const data = (offers || []).map((o) => {
      const map = byOfferId.get(o.id);
      const categories = normalizeMappingCategories(map || {});
      // min/max always from live Razorpay payload — never from Mongo
      return {
        id: o.id, // needed for save payload; not shown in admin UI
        name: o.name,
        status: o.status,
        starts_at: o.starts_at,
        ends_at: o.ends_at,
        payment_method: o.payment_method,
        min_amount: o.min_amount ?? null,
        max_amount: o.max_amount ?? null,
        categories,
        category: categories[0] || "",
        mapping_id: map?._id ? String(map._id) : null,
        source: "razorpay",
      };
    });

    // If filter is "active", still surface mapped offers that exist in Razorpay
    // but are expired/disabled so admin can clear categories.
    const seen = new Set(data.map((d) => d.id));
    for (const o of allOffersForPresence) {
      if (seen.has(o.id)) continue;
      const map = byOfferId.get(o.id);
      if (!map) continue;
      const categories = normalizeMappingCategories(map);
      if (!categories.length) continue;
      data.push({
        id: o.id,
        name: o.name,
        status: o.status || "inactive",
        starts_at: o.starts_at,
        ends_at: o.ends_at,
        payment_method: o.payment_method,
        min_amount: o.min_amount ?? null,
        max_amount: o.max_amount ?? null,
        categories,
        category: categories[0] || "",
        mapping_id: map._id ? String(map._id) : null,
        source: "razorpay",
      });
      seen.add(o.id);
    }

    return NextResponse.json({
      success: true,
      data,
      count: data.length,
      pruned: pruned.length ? pruned : undefined,
      warning: fetchError || undefined,
    });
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

    // Strip leftover fields from older schema versions (min/max/isActive/etc.
    // belong to Razorpay live data, not this mapping collection).
    await RazorpayCategoryOffer.collection.updateOne(
      { _id: doc._id },
      {
        $unset: {
          min_amount: "",
          max_amount: "",
          isActive: "",
          match_tokens: "",
          notes: "",
          priority: "",
          title: "",
          valid_from: "",
          valid_to: "",
        },
      }
    );

    const clean = await RazorpayCategoryOffer.findById(doc._id).lean();
    return NextResponse.json({
      success: true,
      data: {
        ...(clean || doc.toObject()),
        categories: clean?.categories || doc.categories || categories,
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
