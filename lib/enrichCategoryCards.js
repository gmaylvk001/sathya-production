import mongoose from "mongoose";
import Category from "@/models/ecom_category_info";
import Product from "@/models/product";

const DEFAULT_MIN_EXCLUSIVE_PRICE = 2000;
const TV_MIN_EXCLUSIVE_PRICE = 4000;
const APPLIANCE_MIN_EXCLUSIVE_PRICE = 5000;

function getMinExclusivePrice(catDoc) {
  const text = `${catDoc?.category_name || ""} ${catDoc?.category_slug || ""}`.toLowerCase();
  if (
    text.includes("refrigerator") ||
    text.includes("refrigrator") ||
    text.includes("air conditioner") ||
    text.includes("air-conditioner") ||
    text.includes("washing machine") ||
    text.includes("washing-machine") ||
    text.includes("dishwasher") ||
    text.includes("dish-washer")
  ) {
    return APPLIANCE_MIN_EXCLUSIVE_PRICE;
  }
  if (
    text.includes("television") ||
    text.includes("televition") ||
    /(?:^|[^a-z0-9])tv(?:$|[^a-z0-9])/i.test(text)
  ) {
    return TV_MIN_EXCLUSIVE_PRICE;
  }
  return DEFAULT_MIN_EXCLUSIVE_PRICE;
}

/**
 * Enrich Category Cards & Super Matrix items with:
 * - Dynamic lowest active product price > 999 across the selected category & its descendants
 * - Dynamic comma-separated active child category names for the subtitle
 */
export async function enrichCategoryCardItems(items = []) {
  if (!Array.isArray(items) || items.length === 0) return items;

  const allCategories = await Category.find({ status: "Active" })
    .select("_id category_name category_slug md5_cat_name parentid position")
    .sort({ position: 1, category_name: 1 })
    .lean();

  const byId = new Map();
  const byMd5 = new Map();
  const childrenByParent = new Map();

  for (const c of allCategories) {
    const idStr = String(c._id);
    byId.set(idStr, c);
    if (c.md5_cat_name) {
      byMd5.set(String(c.md5_cat_name).trim(), c);
    }
  }

  for (const c of allCategories) {
    let parentIdStr = null;
    const pid = c.parentid ? String(c.parentid).trim() : "";
    if (pid && pid !== "none" && byId.has(pid)) {
      parentIdStr = pid;
    } else if (c.parentid_new && String(c.parentid_new).trim() !== "none") {
      const parentByMd5 = byMd5.get(String(c.parentid_new).trim());
      if (parentByMd5) parentIdStr = String(parentByMd5._id);
    }
    const key = parentIdStr || "none";
    if (!childrenByParent.has(key)) childrenByParent.set(key, []);
    childrenByParent.get(key).push(c);
  }

  function getDescendantIds(rootId, visiting = new Set()) {
    const idStr = String(rootId);
    if (visiting.has(idStr)) return [];
    visiting.add(idStr);
    const ids = [idStr];
    for (const child of childrenByParent.get(idStr) || []) {
      ids.push(...getDescendantIds(child._id, visiting));
    }
    visiting.delete(idStr);
    return ids;
  }

  return Promise.all(
    items.map(async (item) => {
      try {
        let catDoc = null;

        if (item.categoryId && byId.has(String(item.categoryId))) {
          catDoc = byId.get(String(item.categoryId));
        }

        if (!catDoc) {
          const slugRaw = String(item.slug || item.url || "").trim();
          const slugMatch = slugRaw.match(/\/category\/([^\/?#]+)/i);
          const slug =
            (slugMatch
              ? slugMatch[1]
              : slugRaw.replace(/^https?:\/\/[^\/]+/i, "").replace(/^\/+/, "")
            )
              .split("/")
              .filter(Boolean)
              .pop() || "";
          const name = String(item.title || item.imageName || "").trim();

          catDoc = allCategories.find(
            (c) =>
              (slug && String(c.category_slug || "").toLowerCase() === slug.toLowerCase()) ||
              (name && String(c.category_name || "").toLowerCase() === name.toLowerCase())
          );
        }

        if (!catDoc) return item;

        const catIdStr = String(catDoc._id);
        const directChildren = childrenByParent.get(catIdStr) || [];
        const childCategoriesText = directChildren
          .map((c) => c.category_name)
          .filter(Boolean)
          .join(", ");

        const allCatIdStrings = getDescendantIds(catIdStr);
        const allCatObjectIds = allCatIdStrings
          .map((id) =>
            mongoose.Types.ObjectId.isValid(id) ? new mongoose.Types.ObjectId(id) : null
          )
          .filter(Boolean);
        const scopeIds = [...allCatIdStrings, ...allCatObjectIds];

        const orClauses = [
          { category: { $in: scopeIds } },
          { sub_category: { $in: scopeIds } },
        ];
        if (catDoc.md5_cat_name) {
          const escaped = String(catDoc.md5_cat_name).replace(
            /[.*+?^${}()|[\]\\]/g,
            "\\$&"
          );
          orClauses.push({ sub_category_new: { $regex: escaped, $options: "i" } });
        }

        const prods = await Product.find({
          status: "Active",
          $or: orClauses,
        })
          .select("price special_price")
          .lean();

        const minThreshold = getMinExclusivePrice(catDoc);
        const validPrices = [];
        for (const p of prods) {
          const sp = Number(p.special_price);
          const pr = Number(p.price);
          const effective =
            Number.isFinite(sp) && sp > 0 && (!Number.isFinite(pr) || pr <= 0 || sp < pr)
              ? sp
              : pr;
          if (Number.isFinite(effective) && effective > minThreshold) {
            validPrices.push(effective);
          }
        }

        const minPrice = validPrices.length ? Math.min(...validPrices) : null;

        return {
          ...item,
          categoryId: item.categoryId || catIdStr,
          startingPrice: minPrice,
          childCategoriesText: childCategoriesText || item.subtitle || "",
        };
      } catch (err) {
        console.error("enrichCategoryCardItems error:", err);
        return item;
      }
    })
  );
}
