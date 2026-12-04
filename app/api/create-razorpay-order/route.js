import Razorpay from "razorpay";
import { NextResponse } from "next/server";
import dbConnect from "@/lib/db";
import { getAuthUserId } from "@/lib/authRequest";
import { findRelatedOrders } from "@/lib/orderPayment";
import { resolveRazorpayOfferForCart } from "@/lib/razorpayCategoryOffers";

const razorpay = new Razorpay({
  key_id: process.env.NEXT_PUBLIC_RAZORPAY_KEY || process.env.NEXT_PUBLIC_RAZORPAY_TEST_KEY,
  key_secret: process.env.RAZORPAY_SECRET,
});

export async function POST(req) {
  try {
    const authUserId = await getAuthUserId(req);
    if (!authUserId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      order_number,
      amount,
      offer_id: clientOfferId,
      product_ids: productIds = [],
      categories: categoryHints = [],
    } = body;

    let amountPaise = null;

    // Prefer server-side order total when order_number is provided
    if (order_number) {
      await dbConnect();
      const related = await findRelatedOrders(order_number, authUserId);
      if (related.length) {
        const totalRupees = related.reduce(
          (sum, o) => sum + (Number(o.order_amount) || 0),
          0
        );
        if (totalRupees > 0) {
          amountPaise = Math.round(totalRupees * 100);
        }
      }
    }

    // Fallback: client amount only when no order yet (should be rare)
    if (amountPaise == null) {
      if (!amount || isNaN(amount) || Number(amount) <= 0) {
        return NextResponse.json(
          { error: "Valid amount or order_number is required" },
          { status: 400 }
        );
      }
      amountPaise = Math.round(Number(amount));
    }

    if (amountPaise < 100) {
      return NextResponse.json(
        { error: "Order amount too low" },
        { status: 400 }
      );
    }

    const amountRupees = amountPaise / 100;

    // Resolve category + Razorpay min/max amount → offer_id.
    // Explicit client offer_id wins only if valid; otherwise use mapping.
    let resolvedOfferId = null;
    let offerMeta = null;
    let checkoutOffers = null; // null = don't force; [] = hide mapped; [id] = show only this
    let resolveReason = null;

    const explicit = String(clientOfferId || "").trim();
    if (explicit) {
      if (!/^offer_[A-Za-z0-9]+$/.test(explicit)) {
        return NextResponse.json(
          {
            error:
              "Invalid offer_id. Use a Razorpay Dashboard id like offer_xxx, or omit it.",
          },
          { status: 400 }
        );
      }
      resolvedOfferId = explicit;
      checkoutOffers = [explicit];
    } else {
      const resolved = await resolveRazorpayOfferForCart({
        productIds: Array.isArray(productIds) ? productIds : [],
        categoryHints: Array.isArray(categoryHints) ? categoryHints : [],
        amountRupees,
      });
      resolvedOfferId = resolved.offer_id || null;
      offerMeta = resolved.matched || null;
      resolveReason = resolved.reason || null;
      // Always control Checkout offer list when category mappings exist:
      // - match → [offer_id]
      // - amount/category miss → [] so Dashboard "show on checkout" mapped offers stay hidden
      if (Array.isArray(resolved.checkout_offers)) {
        checkoutOffers = resolved.checkout_offers;
      }
    }

    const options = {
      amount: amountPaise,
      currency: "INR",
      receipt: `rcpt_${String(order_number || Date.now()).slice(0, 32)}`,
      notes: {
        order_number: order_number ? String(order_number) : "",
        user_id: String(authUserId),
      },
    };

    if (resolvedOfferId) {
      options.offer_id = resolvedOfferId;
      options.notes.offer_id = resolvedOfferId;
      if (offerMeta?.category) {
        options.notes.offer_category = String(offerMeta.category);
      }
    }

    const order = await razorpay.orders.create(options);

    return NextResponse.json(
      {
        order,
        applied_offer_id: resolvedOfferId,
        applied_offer: offerMeta,
        checkout_offers: checkoutOffers,
        resolve_reason: resolveReason,
        amount_rupees: amountRupees,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Razorpay order creation error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to create order" },
      { status: 500 }
    );
  }
}
