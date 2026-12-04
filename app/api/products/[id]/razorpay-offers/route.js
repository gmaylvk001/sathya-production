import { NextResponse } from "next/server";
import mongoose from "mongoose";
import dbConnect from "@/lib/db";
import Product from "@/models/product";
import { getSellingPrice } from "@/lib/offerCalculator";
import { listMappedRazorpayOffersForProduct } from "@/lib/razorpayCategoryOffers";

export const dynamic = "force-dynamic";

/**
 * GET /api/products/[id]/razorpay-offers?price=1599
 * Public PDP helper: category + Razorpay min/max amount matched offers.
 */
export async function GET(req, context) {
  try {
    const params = await (context?.params || {});
    const id = params?.id;
    if (!id) {
      return NextResponse.json(
        { success: false, error: "Product id is required" },
        { status: 400 }
      );
    }

    await dbConnect();

    const isObjectId = mongoose.isValidObjectId(id);
    const productFilter = isObjectId
      ? { $or: [{ _id: id }, { slug: id }, { item_code: id }] }
      : { $or: [{ slug: id }, { item_code: id }] };

    const product = await Product.findOne(productFilter)
      .select(
        "_id name price special_price lsp category sub_category category_new sub_category_new sub_category_new_name product_type"
      )
      .lean();

    if (!product) {
      return NextResponse.json(
        { success: true, offers: [], message: "Product not found" },
        { status: 200 }
      );
    }

    const url = new URL(req.url);
    const queryPrice = Number(url.searchParams.get("price") || "");
    const amountRupees =
      Number.isFinite(queryPrice) && queryPrice > 0
        ? queryPrice
        : getSellingPrice(product);

    const offers = await listMappedRazorpayOffersForProduct({
      ...product,
      amountRupees,
    });

    return NextResponse.json(
      { success: true, offers, amount: amountRupees },
      {
        status: 200,
        headers: {
          // Never cache: admin mapping / Razorpay status must match PDP immediately
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (error) {
    console.error("GET /api/products/[id]/razorpay-offers:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load offers" },
      { status: 500 }
    );
  }
}
