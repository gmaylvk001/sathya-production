import OwnerProduct from "@/models/OwnerProduct";
import { isUniletProductCardHideAvailabilityShowEnabled } from "@/lib/runtimeEnv";

export function shouldFilterUniletUnavailableCollectionProducts(region) {
  return (
    isUniletProductCardHideAvailabilityShowEnabled() &&
    String(region || "")
      .trim()
      .toLowerCase() === "karnataka"
  );
}

/**
 * Restrict a Product Mongo query to rows whose item_code exists on
 * active Unilet OwnerProduct.product_item_code (case-insensitive).
 * Call after other filters; before count / skip / limit.
 */
export async function applyUniletAvailableOnlyToProductQuery(Product, query) {
  const matching = await Product.find(query).select("_id item_code").lean();
  if (!matching.length) {
    return { ...query, _id: { $in: [] } };
  }

  const ownerCodes = await OwnerProduct.distinct("product_item_code", {
    owner_id: { $regex: /^unilet$/i },
    is_active: true,
    product_item_code: { $nin: [null, ""] },
  });

  const availableLower = new Set(
    ownerCodes
      .map((code) => String(code || "").trim().toLowerCase())
      .filter(Boolean)
  );

  let allowedIds = matching
    .filter((product) =>
      availableLower.has(String(product?.item_code || "").trim().toLowerCase())
    )
    .map((product) => product._id);

  if (query?._id?.$in) {
    const allow = new Set(allowedIds.map((id) => String(id)));
    allowedIds = query._id.$in.filter((id) => allow.has(String(id)));
  }

  return { ...query, _id: { $in: allowedIds } };
}

/**
 * Filter an in-memory product list to Unilet-available item_codes only.
 * Used by collection overview / category-page render when hide flag is On.
 */
export async function filterProductListByUniletAvailability(products = []) {
  const list = Array.isArray(products) ? products : [];
  if (!list.length) return [];

  const ownerCodes = await OwnerProduct.distinct("product_item_code", {
    owner_id: { $regex: /^unilet$/i },
    is_active: true,
    product_item_code: { $nin: [null, ""] },
  });

  const availableLower = new Set(
    ownerCodes
      .map((code) => String(code || "").trim().toLowerCase())
      .filter(Boolean)
  );

  return list.filter((product) =>
    availableLower.has(
      String(
        product?.item_code ||
          product?.product_item_code ||
          product?.rawProduct?.item_code ||
          ""
      )
        .trim()
        .toLowerCase()
    )
  );
}
