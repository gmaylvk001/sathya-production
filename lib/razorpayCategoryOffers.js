import dbConnect from "@/lib/db";
import RazorpayCategoryOffer from "@/models/RazorpayCategoryOffer";
import Product from "@/models/product";

function norm(s) {
  return String(s || "")
    .trim()
    .toLowerCase();
}

export function extractCategoryTokens(item = {}) {
  return [
    item.category,
    item.category_name,
    item.categoryName,
    item.category_new,
    item.sub_category,
    item.sub_category_new,
    item.sub_category_new_name,
    item.product_type,
    item.name,
    item.product_name,
  ]
    .map(norm)
    .filter(Boolean);
}

function categoryMatchesCart(category, cartTokens = []) {
  const c = norm(category);
  if (!c) return false;
  return cartTokens.some((t) => t === c || t.includes(c) || c.includes(t));
}

export function normalizeMappingCategories(mapping = {}) {
  const fromArr = Array.isArray(mapping.categories)
    ? mapping.categories.map((c) => String(c || "").trim()).filter(Boolean)
    : [];
  if (fromArr.length) return Array.from(new Set(fromArr));
  if (mapping.category) return [String(mapping.category).trim()].filter(Boolean);
  return [];
}

/**
 * Resolve offer_id for cart from category mappings only.
 * Razorpay still owns dates/amount/payment rules for that offer.
 */
export async function resolveRazorpayOfferForCart({
  productIds = [],
  categoryHints = [],
  amountRupees = null,
} = {}) {
  await dbConnect();

  const cartTokens = new Set(categoryHints.map(norm).filter(Boolean));
  const ids = (productIds || []).map(String).filter(Boolean);

  if (ids.length) {
    const products = await Product.find({ _id: { $in: ids } })
      .select(
        "name category sub_category category_new sub_category_new sub_category_new_name product_type"
      )
      .lean();
    for (const p of products) {
      extractCategoryTokens(p).forEach((t) => cartTokens.add(t));
    }
  }

  const tokenList = Array.from(cartTokens);
  if (!tokenList.length) {
    return { offer_id: null, matched: null, reason: "no_cart_categories" };
  }

  const mappings = await RazorpayCategoryOffer.find({}).sort({ updatedAt: -1 }).lean();

  const matches = mappings.filter((m) => {
    const cats = normalizeMappingCategories(m);
    return cats.some((c) => categoryMatchesCart(c, tokenList));
  });

  if (!matches.length) {
    return {
      offer_id: null,
      matched: null,
      reason: "no_category_mapping",
      cartTokens: tokenList,
    };
  }

  const best = matches[0];
  const cats = normalizeMappingCategories(best);
  return {
    offer_id: best.razorpay_offer_id,
    matched: {
      id: String(best._id),
      categories: cats,
      category: cats[0] || "",
      razorpay_offer_id: best.razorpay_offer_id,
      razorpay_title: best.razorpay_title || "",
    },
    amountRupees,
    cartTokens: tokenList,
  };
}

export function getRazorpayClientConfig() {
  const key_id =
    process.env.NEXT_PUBLIC_RAZORPAY_KEY ||
    process.env.NEXT_PUBLIC_RAZORPAY_TEST_KEY ||
    "";
  const key_secret = process.env.RAZORPAY_SECRET || "";
  return { key_id, key_secret };
}

/**
 * Fetch offers from Razorpay Dashboard via API.
 */
export async function fetchRazorpayOffers({ status = "active", count = 100 } = {}) {
  const { key_id, key_secret } = getRazorpayClientConfig();
  if (!key_id || !key_secret) {
    throw new Error("Razorpay keys are not configured on the server");
  }

  const auth = Buffer.from(`${key_id}:${key_secret}`).toString("base64");
  const url = new URL("https://api.razorpay.com/v1/offers");
  if (status && String(status).trim()) {
    url.searchParams.set("status", String(status).trim());
  }
  url.searchParams.set("count", String(count));
  url.searchParams.set("skip", "0");

  const res = await fetch(url.toString(), {
    method: "GET",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      json?.error?.description ||
        json?.error?.reason ||
        `Razorpay offers fetch failed (${res.status})`
    );
  }

  const items = Array.isArray(json.items) ? json.items : [];
  return items.map((o) => ({
    id: o.id,
    name: o.name || o.title || "",
    status: o.status || "",
    starts_at: o.starts_at || null,
    ends_at: o.ends_at || null,
    payment_method: o.payment_method || o.payment_methods || null,
  }));
}
