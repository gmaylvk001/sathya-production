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

/** Convert Razorpay amount (usually paise) to rupees. */
function paiseToRupees(value) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  // Razorpay offer amounts are in paise; values like 10/25000 in dashboard
  // still come through API as paise (1000 / 2500000).
  return n / 100;
}

/**
 * Extract min/max order amount (INR) from a Razorpay offer payload.
 * Newer shape: rules.items[].criteria.includes.order.{min_amount,max_amount}
 * Also checks common legacy top-level / condition fields.
 */
export function extractRazorpayOfferAmountRange(offer = {}) {
  let minPaise = null;
  let maxPaise = null;

  const ruleItems = offer?.rules?.items;
  if (Array.isArray(ruleItems)) {
    for (const rule of ruleItems) {
      const order = rule?.criteria?.includes?.order || {};
      if (minPaise == null && order.min_amount != null && order.min_amount !== "") {
        minPaise = Number(order.min_amount);
      }
      if (maxPaise == null && order.max_amount != null && order.max_amount !== "") {
        maxPaise = Number(order.max_amount);
      }
    }
  }

  // Legacy / alternate shapes
  const candidatesMin = [
    offer.min_amount,
    offer.minimum_amount,
    offer?.condition?.min_amount,
    offer?.conditions?.min_amount,
    offer?.offer?.min_amount,
  ];
  const candidatesMax = [
    offer.max_amount,
    offer.maximum_amount,
    offer?.condition?.max_amount,
    offer?.conditions?.max_amount,
    offer?.offer?.max_amount,
  ];
  if (minPaise == null) {
    for (const c of candidatesMin) {
      if (c != null && c !== "" && Number.isFinite(Number(c))) {
        minPaise = Number(c);
        break;
      }
    }
  }
  if (maxPaise == null) {
    for (const c of candidatesMax) {
      if (c != null && c !== "" && Number.isFinite(Number(c))) {
        maxPaise = Number(c);
        break;
      }
    }
  }

  const min_amount = Number.isFinite(minPaise) ? paiseToRupees(minPaise) : null;
  const max_amount = Number.isFinite(maxPaise) ? paiseToRupees(maxPaise) : null;

  return { min_amount, max_amount };
}

/** True if amount (INR) is within Razorpay offer min/max range. */
export function amountWithinRazorpayOfferRange(amountRupees, offerLike = {}) {
  const amt = Number(amountRupees);
  if (!Number.isFinite(amt)) return true;

  const min =
    offerLike.min_amount != null
      ? Number(offerLike.min_amount)
      : extractRazorpayOfferAmountRange(offerLike).min_amount;
  const max =
    offerLike.max_amount != null
      ? Number(offerLike.max_amount)
      : extractRazorpayOfferAmountRange(offerLike).max_amount;

  if (Number.isFinite(min) && amt < min) return false;
  if (Number.isFinite(max) && amt > max) return false;
  return true;
}

function formatAmountRangeLabel(minAmount, maxAmount) {
  const fmt = (n) => `₹${Number(n).toLocaleString("en-IN")}`;
  if (minAmount != null && maxAmount != null) {
    return `${fmt(minAmount)} – ${fmt(maxAmount)}`;
  }
  if (minAmount != null) return `Min ${fmt(minAmount)}`;
  if (maxAmount != null) return `Up to ${fmt(maxAmount)}`;
  return "";
}

/**
 * Resolve offer_id for cart from category mappings + Razorpay amount range.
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
  const mappings = await RazorpayCategoryOffer.find({}).sort({ updatedAt: -1 }).lean();
  const managedOfferIds = mappings
    .map((m) => String(m.razorpay_offer_id || "").trim())
    .filter((id) => /^offer_[A-Za-z0-9]+$/.test(id));

  if (!tokenList.length) {
    return {
      offer_id: null,
      matched: null,
      reason: "no_cart_categories",
      // Suppress mapped offers in Razorpay Checkout when cart has no category match
      checkout_offers: managedOfferIds.length ? [] : null,
      managed_offer_ids: managedOfferIds,
    };
  }

  const categoryMatches = mappings.filter((m) => {
    const cats = normalizeMappingCategories(m);
    return cats.some((c) => categoryMatchesCart(c, tokenList));
  });

  if (!categoryMatches.length) {
    return {
      offer_id: null,
      matched: null,
      reason: "no_category_mapping",
      cartTokens: tokenList,
      // Outside mapped categories → do not show our mapped offers in Checkout UI
      checkout_offers: managedOfferIds.length ? [] : null,
      managed_offer_ids: managedOfferIds,
    };
  }

  let razorpayOffers = [];
  try {
    razorpayOffers = await fetchRazorpayOffers({ status: "active", count: 100 });
  } catch (err) {
    console.error("resolveRazorpayOfferForCart Razorpay fetch:", err.message);
  }
  const byId = new Map(razorpayOffers.map((o) => [o.id, o]));

  const matches = categoryMatches.filter((m) => {
    const rz = byId.get(m.razorpay_offer_id);
    // No Razorpay details → cannot verify amount range; do not auto-apply
    if (!rz) return false;
    const status = String(rz.status || "").toLowerCase();
    if (status && !["active", "enabled"].includes(status)) return false;
    return amountWithinRazorpayOfferRange(amountRupees, rz);
  });

  if (!matches.length) {
    return {
      offer_id: null,
      matched: null,
      reason: "no_amount_match",
      cartTokens: tokenList,
      amountRupees,
      // Amount outside Razorpay min/max → hide mapped offers on Checkout popup
      checkout_offers: [],
      managed_offer_ids: managedOfferIds,
    };
  }

  const best = matches[0];
  const cats = normalizeMappingCategories(best);
  const rz = byId.get(best.razorpay_offer_id);
  return {
    offer_id: best.razorpay_offer_id,
    matched: {
      id: String(best._id),
      categories: cats,
      category: cats[0] || "",
      razorpay_offer_id: best.razorpay_offer_id,
      razorpay_title: rz?.name || best.razorpay_title || "",
      min_amount: rz?.min_amount ?? null,
      max_amount: rz?.max_amount ?? null,
    },
    amountRupees,
    cartTokens: tokenList,
    checkout_offers: [best.razorpay_offer_id],
    managed_offer_ids: managedOfferIds,
  };
}

function formatOfferPeriod(startsAt, endsAt) {
  const fmt = (ts) => {
    if (!ts) return null;
    const n = Number(ts);
    if (!Number.isFinite(n) || n <= 0) return null;
    const ms = n < 1e12 ? n * 1000 : n;
    return new Date(ms).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };
  const from = fmt(startsAt);
  const to = fmt(endsAt);
  if (!from && !to) return "";
  if (from && to) return `${from} – ${to}`;
  return from || to || "";
}

/**
 * List Razorpay Dashboard offers mapped to a product's categories (for PDP display).
 * Also filters by product/order amount vs Razorpay min/max order amount.
 */
export async function listMappedRazorpayOffersForProduct(productOrHints = {}) {
  await dbConnect();

  let product = null;
  let categoryHints = [];
  let amountRupees = null;

  if (productOrHints && typeof productOrHints === "object") {
    if (Array.isArray(productOrHints.categoryHints)) {
      categoryHints = productOrHints.categoryHints;
    }
    if (productOrHints.amountRupees != null) {
      amountRupees = Number(productOrHints.amountRupees);
    } else if (productOrHints.price != null) {
      amountRupees = Number(productOrHints.price);
    }
    if (productOrHints._id || productOrHints.name || productOrHints.category) {
      product = productOrHints;
    }
  }

  const cartTokens = new Set(categoryHints.map(norm).filter(Boolean));
  if (product) {
    extractCategoryTokens(product).forEach((t) => cartTokens.add(t));
    if (!Number.isFinite(amountRupees) || amountRupees <= 0) {
      const sp = Number(product.special_price);
      const p = Number(product.price);
      if (Number.isFinite(sp) && sp > 0) amountRupees = sp;
      else if (Number.isFinite(p) && p > 0) amountRupees = p;
    }
  }

  const tokenList = Array.from(cartTokens);
  if (!tokenList.length) return [];

  const mappings = await RazorpayCategoryOffer.find({}).sort({ updatedAt: -1 }).lean();
  const matchedMappings = mappings.filter((m) => {
    const cats = normalizeMappingCategories(m);
    return cats.some((c) => categoryMatchesCart(c, tokenList));
  });

  if (!matchedMappings.length) return [];

  let razorpayOffers = [];
  try {
    razorpayOffers = await fetchRazorpayOffers({ status: "active", count: 100 });
  } catch (err) {
    console.error("listMappedRazorpayOffersForProduct Razorpay fetch:", err.message);
  }

  const byId = new Map(razorpayOffers.map((o) => [o.id, o]));

  return matchedMappings
    .map((m) => {
      const cats = normalizeMappingCategories(m);
      const rz = byId.get(m.razorpay_offer_id);

      // CRITICAL: never show from Mongo mapping alone.
      // If Razorpay no longer returns this offer (expired/inactive/missing), hide on PDP.
      if (!rz) return null;

      const status = String(rz.status || "").toLowerCase();
      const isActive = !status || ["active", "enabled"].includes(status);
      if (!isActive) return null;

      // Enforce Razorpay dashboard min/max amount on product price
      if (!amountWithinRazorpayOfferRange(amountRupees, rz)) {
        return null;
      }

      const min_amount = rz.min_amount ?? null;
      const max_amount = rz.max_amount ?? null;

      return {
        title: rz.name || m.razorpay_title || "Payment offer",
        status: rz.status || "active",
        categories: cats,
        starts_at: rz.starts_at || null,
        ends_at: rz.ends_at || null,
        period_label: formatOfferPeriod(rz.starts_at, rz.ends_at),
        min_amount,
        max_amount,
        amount_range_label: formatAmountRangeLabel(min_amount, max_amount),
        payment_method: rz.payment_method || null,
        note: "Available at checkout on eligible payment methods",
      };
    })
    .filter(Boolean);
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
  return items.map((o) => {
    const range = extractRazorpayOfferAmountRange(o);
    return {
      id: o.id,
      name: o.name || o.title || o.display_name || "",
      status: o.status || "",
      starts_at: o.starts_at || null,
      ends_at: o.ends_at || null,
      payment_method: o.payment_method || o.payment_methods || null,
      min_amount: range.min_amount,
      max_amount: range.max_amount,
      // keep raw for future fields if needed
      raw: o,
    };
  });
}
