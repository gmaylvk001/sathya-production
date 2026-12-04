import HomePage from "@/models/homePage";
import HomeTopBanner from "@/models/homeTopBanner";
import HomeImageCarousel from "@/models/homeImageCarousel";
import HomeProductCarousel from "@/models/homeProductCarousel";
import HomeBannerSideProducts from "@/models/homeBannerSideProducts";
import HomeBannerFourProducts from "@/models/homeBannerFourProducts";
import HomeBannerGrid from "@/models/homeBannerGrid";
import HomeImageColumns from "@/models/homeImageColumns";
import HomeSingleBannerProducts from "@/models/homeSingleBannerProducts";
import HomeBrandCarousel from "@/models/homeBrandCarousel";
import HomeImageHotspotBanner from "@/models/homeImageHotspotBanner";
import HomeContent from "@/models/homeContent";
import HomeSplitBanner from "@/models/homeSplitBanner";
import HomeCircleImageCarousel from "@/models/homeCircleImageCarousel";
import HomeSuperCategories from "@/models/homeSuperCategories";
import HomeWhyBuyReasons from "@/models/homeWhyBuyReasons";
import HomeDealOfTheDay from "@/models/homeDealOfTheDay";
import VideoCard from "@/models/VideoCard";
import Product from "@/models/product";
import { COMPONENT_TYPES, PAGE_TYPES } from "@/lib/categoryPageComponents/registry";
import { enrichCategoryCardItems } from "@/lib/enrichCategoryCards";
import {
  buildStorefrontDealConfig,
  enrichDealProduct,
  isDealLive,
} from "@/lib/dealOfTheDay";
import {
  buildBrandHref,
  hasOverviewAvailability,
} from "@/lib/categoryPageComponents/categoryHref";
import { getCategoryPagesAvailability } from "@/lib/categoryPageComponents/resolvePageComponents";
import {
  brandsToCarouselItems,
  resolveAllBrands,
} from "@/lib/categoryPageComponents/resolveCategoryBrands";

import Category from "@/models/ecom_category_info";
import Brand from "@/models/ecom_brand_info";
import mongoose from "mongoose";
import { filterHomeInStockProducts } from "@/components/product/AvailableInStoreNotice";

function resolveHref(raw) {
  const link = String(raw || "").trim();
  if (!link) return "";
  if (/^https?:\/\//i.test(link) || link.startsWith("/")) return link;
  return `/category/${link.replace(/^\/+/, "")}`;
}

const PRODUCT_SELECT =
  "name slug images price special_price model_number item_code stock_status quantity brand category sub_category movement lsp status hasVariants variants";

const IN_STOCK_MONGO_AND = [
  {
    stock_status: {
      $nin: [
        "Out of Stock",
        "out of stock",
        "outofstock",
        "out_of_stock",
        "OUT OF STOCK",
        "Sold Out",
        "sold out",
        "soldout",
        "sold_out",
        "SOLD OUT",
      ],
    },
  },
  {
    $or: [
      { quantity: { $gte: 10 } },
      { quantity: { $exists: false } },
      { quantity: null },
    ],
  },
];

async function resolveActiveProducts(refs, fallbackOptions = {}) {
  const sorted = [...(refs || [])].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0)
  );
  const ids = sorted.map((r) => r.productId).filter(Boolean);
  let found = [];
  if (ids.length) {
    found = await Product.find({
      _id: { $in: ids },
      status: "Active",
      $and: IN_STOCK_MONGO_AND,
    })
      .select(PRODUCT_SELECT)
      .lean();
  }

  const byId = Object.fromEntries(found.map((p) => [String(p._id), p]));
  let result = filterHomeInStockProducts(
    sorted.map((r) => byId[String(r.productId)]).filter(Boolean)
  );

  const minRequired = fallbackOptions.minCount || 4;
  if (result.length < minRequired) {
    const limit = fallbackOptions.limit || 12;
    const needed = Math.max(0, limit - result.length);
    const excludeIds = result.map((p) => p._id);
    const fallbackQuery = {
      status: "Active",
      $and: [...IN_STOCK_MONGO_AND],
    };

    if (excludeIds.length) {
      fallbackQuery._id = { $nin: excludeIds };
    }

    const term = String(fallbackOptions.searchTerm || fallbackOptions.categoryName || "").trim();
    const link = String(fallbackOptions.seeAllLink || "").trim();
    let hasCategoryScope = false;

    if (term || link) {
      const slugCandidate = link.replace(/^\/(category\/)?/, "").replace(/^\/+/, "");
      const searchWords = term.split(/[\s&,-]+/).filter((w) => w.length > 2);
      const orClauses = [];

      if (slugCandidate) {
        orClauses.push({ category_slug: { $regex: slugCandidate, $options: "i" } });
      }
      if (term) {
        orClauses.push({ category_name: { $regex: term, $options: "i" } });
      }
      searchWords.forEach((w) => {
        orClauses.push({ category_name: { $regex: w, $options: "i" } });
      });

      let matchedCats = [];
      if (orClauses.length) {
        matchedCats = await Category.find({ $or: orClauses }).select("_id").lean();
      }

      const catIds = matchedCats.map((c) => c._id);
      const catIdStrings = matchedCats.map((c) => String(c._id));

      if (catIds.length) {
        hasCategoryScope = true;
        fallbackQuery.$or = [
          { category: { $in: [...catIds, ...catIdStrings] } },
          { sub_category: { $in: [...catIds, ...catIdStrings] } },
        ];
      } else if (searchWords.length) {
        hasCategoryScope = true;
        fallbackQuery.name = { $regex: searchWords[0], $options: "i" };
      }
    }

    let fallbackProducts = needed > 0
      ? await Product.find(fallbackQuery)
        .select(PRODUCT_SELECT)
        .sort({ createdAt: -1, _id: -1 })
        .limit(needed * 3)
        .lean()
      : [];

    fallbackProducts = filterHomeInStockProducts(fallbackProducts).slice(0, needed);

    if (!hasCategoryScope && fallbackProducts.length === 0 && result.length === 0 && limit > 0) {
      const globalFallback = await Product.find({
        status: "Active",
        $and: IN_STOCK_MONGO_AND,
      })
        .select(PRODUCT_SELECT)
        .sort({ createdAt: -1, _id: -1 })
        .limit(limit * 3)
        .lean();
      fallbackProducts = filterHomeInStockProducts(globalFallback).slice(0, limit);
    }

    result = [...result, ...fallbackProducts];
  }

  return result;
}

async function enrichCircleItems(items) {
  return Promise.all(
    items.map(async (item) => {
      if (item.startingPrice && item.brands) return item;

      const slugRaw = String(item.slug || item.url || "").trim();
      const slugMatch = slugRaw.match(/\/category\/([^\/?#]+)/i);
      const slug = slugMatch
        ? slugMatch[1]
        : slugRaw.replace(/^https?:\/\/[^\/]+/i, "").replace(/^\/+/, "");
      const name = String(item.imageName || "").trim();

      try {
        const catDoc = await Category.findOne({
          $or: [
            { category_slug: slug },
            { category_slug: new RegExp(`^${slug}$`, "i") },
            { category_name: new RegExp(`^${name}$`, "i") },
          ],
        })
          .select("_id category_name")
          .lean();

        if (catDoc) {
          const subDocs = await Category.find({ parent_id: catDoc._id })
            .select("_id")
            .lean();
          const allCatIds = [String(catDoc._id), ...subDocs.map((s) => String(s._id))];

          const slugLower = slug.toLowerCase();
          let minThreshold = 500;
          if (slugLower.includes("conditioner")) minThreshold = 15000;
          else if (slugLower.includes("refrigerator")) minThreshold = 8000;
          else if (slugLower.includes("washing")) minThreshold = 7000;
          else if (slugLower.includes("television") || slugLower.includes("tv")) minThreshold = 6000;
          else if (slugLower.includes("mobile")) minThreshold = 4000;
          else if (slugLower.includes("laptop")) minThreshold = 15000;

          const prods = await Product.find({
            status: "Active",
            $or: [
              { category: { $in: allCatIds } },
              { sub_category: { $in: allCatIds } },
            ],
            $and: [
              {
                $or: [
                  { special_price: { $gte: minThreshold } },
                  { price: { $gte: minThreshold } },
                ],
              },
            ],
          })
            .select("price special_price brand")
            .lean();

          if (prods.length > 0) {
            const prices = prods
              .map((p) =>
                p.special_price && p.special_price >= minThreshold ? p.special_price : p.price
              )
              .filter((p) => p && p >= minThreshold);
            const minPrice = prices.length ? Math.min(...prices) : null;

            const brandIds = [...new Set(prods.map((p) => p.brand).filter(Boolean))];
            let brandNames = [];
            if (brandIds.length) {
              const bDocs = await Brand.find({
                $or: [
                  {
                    _id: {
                      $in: brandIds
                        .map((id) => {
                          try {
                            return new mongoose.Types.ObjectId(id);
                          } catch {
                            return null;
                          }
                        })
                        .filter(Boolean),
                    },
                  },
                  { brand_id: { $in: brandIds } },
                ],
              })
                .select("brand_name name")
                .limit(4)
                .lean();
              brandNames = bDocs.map((b) => b.brand_name || b.name).filter(Boolean);
            }

            return {
              ...item,
              startingPrice: item.startingPrice || minPrice,
              brands: item.brands || (brandNames.length ? brandNames.join(", ") : null),
            };
          }
        }
      } catch (err) {
        console.error("enrichCircleItem error:", err);
      }

      return item;
    })
  );
}

/**
 * Resolve storefront-ready components for the Home page builder.
 * Same component shape as category render so shared UI components work.
 */
export async function resolveHomePageComponents(targetRegion = "all") {
  const page = await HomePage.findOne({ status: "active" }).lean();

  if (!page) {
    return { success: true, hasDesign: false, components: [], page: null };
  }

  const pageId = page._id;
  const sorted = [...(page.components || [])]
    .filter((c) => c.isActive !== false)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const filterBannersByRegion = (rawBanners, region) => {
    const now = new Date();
    let list = (rawBanners || [])
      .filter((b) => {
        if (b.isActive === false) return false;
        if (b.startDate && new Date(b.startDate) > now) return false;
        if (b.endDate && new Date(b.endDate) < now) return false;
        return true;
      })
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    if (region && region !== "all") {
      const reg = String(region).toLowerCase();
      const regionBanners = list.filter(
        (b) => (b.state || "all").toLowerCase() === reg
      );
      if (regionBanners.length > 0) {
        list = regionBanners;
      } else {
        list = list.filter((b) => !b.state || b.state === "all");
      }
    }
    return list
      .map((b) => {
        const mode =
          b.mode === "big-left" || b.mode === "big-right" ? b.mode : "single";
        const mainImg = String(b.desktopImage || b.mobileImage || "").trim();
        if (!mainImg) return null;

        if (mode === "single") {
          return { ...b, mode: "single" };
        }

        const s1 = b.smallBanner1 || {};
        const s2 = b.smallBanner2 || {};
        const s1Img = String(s1.desktopImage || s1.mobileImage || "").trim();
        const s2Img = String(s2.desktopImage || s2.mobileImage || "").trim();
        if (!s1Img || !s2Img) return null;

        const resolveSmallSlot = (slot = {}) => ({
          desktopImage: slot.desktopImage || "",
          mobileImage: slot.mobileImage || "",
          url: resolveHref(slot.url),
          heading: slot.heading || "",
          description: slot.description || "",
          buttonText: slot.buttonText || "",
          buttonUrl: resolveHref(slot.buttonUrl),
          overlayAlign: slot.overlayAlign || "bottom-left",
          textColor: slot.textColor || "#ffffff",
          showGradientOverlay: slot.showGradientOverlay !== false,
        });

        return {
          ...b,
          mode,
          url: resolveHref(b.url),
          buttonUrl: resolveHref(b.buttonUrl),
          smallBanner1: resolveSmallSlot(s1),
          smallBanner2: resolveSmallSlot(s2),
        };
      })
      .filter(Boolean);
  };

  // Legacy fallback: top banner only, no layout rows yet
  if (!sorted.length) {
    const top = await HomeTopBanner.findOne({
      pageId,
      status: "active",
    }).lean();
    if (!top) {
      return { success: true, hasDesign: false, components: [], page };
    }
    const banners = filterBannersByRegion(top.banners, targetRegion);
    const components = banners.length
      ? [
        {
          type: COMPONENT_TYPES.TOP_BANNER,
          order: 0,
          config: { banners },
        },
      ]
      : [];
    return {
      success: true,
      hasDesign: components.length > 0,
      components,
      page,
    };
  }

  const components = [];

  for (const item of sorted) {
    if (item.type === COMPONENT_TYPES.TOP_BANNER) {
      const top = await HomeTopBanner.findOne({
        pageId,
        status: "active",
      }).lean();
      if (!top) continue;
      const banners = filterBannersByRegion(top.banners, targetRegion);
      if (!banners.length) continue;
      components.push({
        instanceId: item.instanceId,
        type: item.type,
        order: item.order,
        config: { banners },
      });
    } else if (item.type === COMPONENT_TYPES.IMAGE_CAROUSEL) {
      let carousel = null;
      if (item.configId) {
        carousel = await HomeImageCarousel.findById(item.configId).lean();
      }
      if (!carousel) {
        carousel = await HomeImageCarousel.findOne({
          instanceId: item.instanceId,
        }).lean();
      }
      if (!carousel || carousel.status !== "active") continue;
      const items = (carousel.items || [])
        .filter((i) => i.isActive !== false && i.image)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      if (!items.length) continue;
      components.push({
        instanceId: item.instanceId,
        type: item.type,
        order: item.order,
        config: {
          name: carousel.name,
          showGap: Boolean(carousel.showGap),
          items,
        },
      });
    } else if (item.type === COMPONENT_TYPES.PRODUCT_CAROUSEL) {
      let carousel = null;
      if (item.configId) {
        carousel = await HomeProductCarousel.findById(item.configId).lean();
      }
      if (!carousel) {
        carousel = await HomeProductCarousel.findOne({
          instanceId: item.instanceId,
        }).lean();
      }
      if (!carousel || carousel.status !== "active") continue;
      const products = await resolveActiveProducts(carousel.products, {
        searchTerm: carousel.name,
        seeAllLink: carousel.seeAllLink,
        minCount: 4,
        limit: 12,
      });
      if (!products.length) continue;

      const rawLink = String(carousel.seeAllLink || "").trim();
      let seeAllHref = "";
      if (rawLink) {
        if (/^https?:\/\//i.test(rawLink) || rawLink.startsWith("/")) {
          seeAllHref = rawLink;
        } else {
          seeAllHref = `/category/${rawLink.replace(/^\/+/, "")}`;
        }
      }

      components.push({
        instanceId: item.instanceId,
        type: item.type,
        order: item.order,
        config: {
          name: carousel.name,
          products,
          seeAllHref,
        },
      });
    } else if (item.type === COMPONENT_TYPES.BANNER_SIDE_PRODUCTS) {
      let block = null;
      if (item.configId) {
        block = await HomeBannerSideProducts.findById(item.configId).lean();
      }
      if (!block) {
        block = await HomeBannerSideProducts.findOne({
          instanceId: item.instanceId,
        }).lean();
      }
      if (!block || block.status !== "active") continue;
      if (!block.mainBannerDesktop || !block.sideBannerImage) continue;

      const products = await resolveActiveProducts(block.products, {
        searchTerm: block.name,
        seeAllLink: block.mainBannerUrl || block.sideBannerUrl,
        minCount: 4,
        limit: 12,
      });

      components.push({
        instanceId: item.instanceId,
        type: item.type,
        order: item.order,
        config: {
          name: block.name,
          mainBannerDesktop: block.mainBannerDesktop,
          mainBannerMobile: block.mainBannerMobile || block.mainBannerDesktop,
          mainBannerHref: resolveHref(block.mainBannerUrl),
          sideBannerImage: block.sideBannerImage,
          sideBannerHref: resolveHref(block.sideBannerUrl),
          sideBannerPosition:
            block.sideBannerPosition === "right" ? "right" : "left",
          products,
        },
      });
    } else if (item.type === COMPONENT_TYPES.BANNER_FOUR_PRODUCTS) {
      let block = null;
      if (item.configId) {
        block = await HomeBannerFourProducts.findById(item.configId).lean();
      }
      if (!block) {
        block = await HomeBannerFourProducts.findOne({
          instanceId: item.instanceId,
        }).lean();
      }
      if (!block || block.status !== "active") continue;
      if (!block.bannerDesktop) continue;

      const tiles = [...(block.tiles || [])]
        .filter((t) => t.image)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        .slice(0, 4);
      if (tiles.length < 3) continue;

      const products = await resolveActiveProducts(block.products, {
        searchTerm: block.name,
        seeAllLink: block.bannerUrl,
        minCount: 4,
        limit: 12,
      });

      components.push({
        instanceId: item.instanceId,
        type: item.type,
        order: item.order,
        config: {
          name: block.name,
          bannerDesktop: block.bannerDesktop,
          bannerMobile: block.bannerMobile || block.bannerDesktop,
          bannerHref: resolveHref(block.bannerUrl),
          tilesBgColor: block.tilesBgColor || "#0d9488",
          tiles: tiles.map((t) => ({
            image: t.image,
            url: t.url || "",
          })),
          products,
        },
      });
    } else if (item.type === COMPONENT_TYPES.BANNER_GRID) {
      let block = null;
      if (item.configId) {
        block = await HomeBannerGrid.findById(item.configId).lean();
      }
      if (!block) {
        block = await HomeBannerGrid.findOne({
          instanceId: item.instanceId,
        }).lean();
      }
      if (!block || block.status !== "active") continue;

      const count = [2, 3, 4].includes(block.imageCount)
        ? block.imageCount
        : 4;
      const banners = [...(block.banners || [])]
        .filter((b) => b.image)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        .slice(0, count);
      if (banners.length < 2) continue;

      const refs = [...(block.products || [])].sort(
        (a, b) => (a.order ?? 0) - (b.order ?? 0)
      );
      let products = [];
      if (block.productName) {
        products = await resolveActiveProducts(refs, {
          searchTerm: block.productName || block.name,
          minCount: 6,
          limit: 12,
        });
      }

      const rawLink = String(block.seeAllLink || "").trim();
      let seeAllHref = "";
      if (rawLink) {
        if (/^https?:\/\//i.test(rawLink) || rawLink.startsWith("/")) {
          seeAllHref = rawLink;
        } else {
          seeAllHref = `/category/${rawLink.replace(/^\/+/, "")}`;
        }
      }

      components.push({
        instanceId: item.instanceId,
        type: item.type,
        order: item.order,
        config: {
          name: block.name,
          productName: block.productName,
          seeAllLink: block.seeAllLink || "",
          seeAllHref,
          products,
          showGap: Boolean(block.showGap),
          banners: banners.map((b) => ({
            image: b.image,
            url: b.url || "",
          })),
        },
      });
    } else if (item.type === COMPONENT_TYPES.IMAGE_COLUMNS) {
      let block = null;
      if (item.configId) {
        block = await HomeImageColumns.findById(item.configId).lean();
      }
      if (!block) {
        block = await HomeImageColumns.findOne({
          instanceId: item.instanceId,
        }).lean();
      }
      if (!block || block.status !== "active") continue;

      const layout = ["center_big", "left_big", "right_big"].includes(
        block.layout
      )
        ? block.layout
        : "center_big";
      const images = [...(block.images || [])]
        .filter((img) => img?.image && img?.slot)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      if (images.length < 5) continue;

      components.push({
        instanceId: item.instanceId,
        type: item.type,
        order: item.order,
        config: {
          name: block.name,
          layout,
          showGap: Boolean(block.showGap),
          images: images.map((img) => ({
            image: img.image,
            url: img.url || "",
            slot: img.slot,
          })),
        },
      });
    } else if (item.type === COMPONENT_TYPES.SINGLE_BANNER_PRODUCTS) {
      let block = null;
      if (item.configId) {
        block = await HomeSingleBannerProducts.findById(item.configId).lean();
      }
      if (!block) {
        block = await HomeSingleBannerProducts.findOne({
          instanceId: item.instanceId,
        }).lean();
      }
      if (!block || block.status !== "active") continue;
      if (!block.bannerDesktop) continue;

      const refs = [...(block.products || [])].sort(
        (a, b) => (a.order ?? 0) - (b.order ?? 0)
      );

      const products = await resolveActiveProducts(refs, {
        searchTerm: block.name,
        seeAllLink: block.bannerUrl,
        minCount: 6,
        limit: 12,
      });
      if (products.length < 1) continue;

      components.push({
        instanceId: item.instanceId,
        type: item.type,
        order: item.order,
        config: {
          name: block.name,
          bannerDesktop: block.bannerDesktop,
          bannerMobile: block.bannerMobile || block.bannerDesktop,
          bannerHref: resolveHref(block.bannerUrl),
          products,
        },
      });
    } else if (item.type === COMPONENT_TYPES.BRAND_CAROUSEL) {
      let carousel = null;
      if (item.configId) {
        carousel = await HomeBrandCarousel.findById(item.configId).lean();
      }
      if (!carousel) {
        carousel = await HomeBrandCarousel.findOne({
          instanceId: item.instanceId,
        }).lean();
      }
      if (!carousel || carousel.status !== "active") continue;

      let items = [];
      if (carousel.autoBrandsFromCategory) {
        const brands = await resolveAllBrands(50);
        const availability = await getCategoryPagesAvailability(
          brands
            .filter((b) => b._id)
            .map((b) => ({
              categoryId: String(b._id),
              pageType: PAGE_TYPES.BRAND,
            }))
        );
        items = brandsToCarouselItems(
          brands.map((brand) => ({
            ...brand,
            url: buildBrandHref(
              brand.brand_slug,
              hasOverviewAvailability(
                availability,
                brand._id,
                PAGE_TYPES.BRAND
              )
            ),
          }))
        );
      } else {
        const productCounts = await Product.aggregate([
          {
            $match: {
              $or: [
                { status: "Active" },
                { status: "active" },
                { status: { $exists: false } },
                { status: null },
              ],
            },
          },
          {
            $group: {
              _id: { $toString: "$brand" },
              count: { $sum: 1 },
            },
          },
        ]);
        const countMap = new Map();
        productCounts.forEach((c) => {
          if (c._id && c._id !== "null") countMap.set(c._id, c.count);
        });

        items = (carousel.items || [])
          .filter((i) => {
            if (i.isActive === false || !i.image) return false;
            const bId = String(i.brandId || i._id || "");
            const count = countMap.get(bId) || 0;
            return count >= 50;
          })
          .sort((a, b) => {
            const countA = countMap.get(String(a.brandId || a._id || "")) || 0;
            const countB = countMap.get(String(b.brandId || b._id || "")) || 0;
            return countB - countA;
          });
      }
      if (!items.length) continue;

      components.push({
        instanceId: item.instanceId,
        type: item.type,
        order: item.order,
        config: {
          name: carousel.name,
          showGap: Boolean(carousel.showGap),
          autoBrandsFromCategory: Boolean(carousel.autoBrandsFromCategory),
          items,
        },
      });
    } else if (item.type === COMPONENT_TYPES.IMAGE_HOTSPOT_BANNER) {
      let block = null;
      if (item.configId) {
        block = await HomeImageHotspotBanner.findById(item.configId).lean();
      }
      if (!block) {
        block = await HomeImageHotspotBanner.findOne({
          instanceId: item.instanceId,
        }).lean();
      }
      if (!block || block.status !== "active") continue;
      if (!block.bannerImage) continue;

      const hotspots = [...(block.hotspots || [])]
        .filter((h) => h && h.isActive !== false && h.link)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

      components.push({
        instanceId: item.instanceId,
        type: item.type,
        order: item.order,
        config: {
          name: block.name,
          bannerImage: block.bannerImage,
          hotspots,
        },
      });
    } else if (item.type === COMPONENT_TYPES.CATEGORY_CONTENT) {
      let block = null;
      if (item.configId) {
        block = await HomeContent.findById(item.configId).lean();
      }
      if (!block) {
        block = await HomeContent.findOne({
          instanceId: item.instanceId,
        }).lean();
      }
      if (!block || block.status !== "active") continue;
      const text = String(block.content || "").trim();
      if (!text) continue;

      components.push({
        instanceId: item.instanceId,
        type: item.type,
        order: item.order,
        config: {
          name: block.name || "",
          content: text,
        },
      });
    } else if (item.type === COMPONENT_TYPES.SPLIT_BANNER) {
      let block = null;
      if (item.configId) {
        block = await HomeSplitBanner.findById(item.configId).lean();
      }
      if (!block) {
        block = await HomeSplitBanner.findOne({
          instanceId: item.instanceId,
        }).lean();
      }
      if (!block || block.status !== "active") continue;

      const bannerCount = Number(block.bannerCount) === 2 ? 2 : 1;
      const banners = [...(block.banners || [])]
        .filter((b) => b?.image)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        .slice(0, bannerCount);
      if (banners.length < bannerCount) continue;

      components.push({
        instanceId: item.instanceId,
        type: item.type,
        order: item.order,
        config: {
          bannerCount,
          banners: banners.map((b) => ({
            image: b.image,
            url: b.url || "",
            order: b.order ?? 0,
          })),
        },
      });
    } else if (item.type === COMPONENT_TYPES.CIRCLE_IMAGE_CAROUSEL) {
      let carousel = null;
      if (item.configId) {
        carousel = await HomeCircleImageCarousel.findById(item.configId).lean();
      }
      if (!carousel) {
        carousel = await HomeCircleImageCarousel.findOne({
          instanceId: item.instanceId,
        }).lean();
      }
      if (!carousel || carousel.status !== "active") continue;
      const items = (carousel.items || [])
        .filter((i) => i.isActive !== false && i.image)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      if (!items.length) continue;
      const enrichedItems = await enrichCategoryCardItems(items);
      components.push({
        instanceId: item.instanceId,
        type: item.type,
        order: item.order,
        config: {
          name: carousel.name,
          kicker: carousel.kicker || "",
          cardShape: carousel.cardShape || "rounded-card",
          cardBgColor: carousel.cardBgColor || "#f3f4f6",
          shape: carousel.shape || "rounded-rect",
          bgColor: carousel.bgColor || "#ffffff",
          items: enrichedItems,
        },
      });
    } else if (item.type === COMPONENT_TYPES.SUPER_CATEGORIES) {
      let superCat = null;
      if (item.configId) {
        superCat = await HomeSuperCategories.findById(item.configId).lean();
      }
      if (!superCat) {
        superCat = await HomeSuperCategories.findOne({
          instanceId: item.instanceId,
        }).lean();
      }
      if (!superCat || superCat.status !== "active") continue;
      const items = (superCat.items || [])
        .filter((i) => i.isActive !== false && i.image)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      if (!items.length) continue;
      components.push({
        instanceId: item.instanceId,
        type: item.type,
        order: item.order,
        config: {
          name: superCat.name || "Explore Super-Categories",
          kicker: superCat.kicker || "DEPARTMENT MATRIX",
          viewAllText: superCat.viewAllText || "View All 84 Sub-Categories",
          viewAllUrl: superCat.viewAllUrl || "/categories",
          items,
        },
      });
    } else if (item.type === COMPONENT_TYPES.WHY_BUY_REASONS) {
      let whyBuy = null;
      if (item.configId) {
        whyBuy = await HomeWhyBuyReasons.findById(item.configId).lean();
      }
      if (!whyBuy) {
        whyBuy = await HomeWhyBuyReasons.findOne({
          instanceId: item.instanceId,
        }).lean();
      }
      if (!whyBuy || whyBuy.status !== "active") continue;
      const items = (whyBuy.items || [])
        .filter((i) => i.isActive !== false && i.title)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      if (!items.length) continue;
      components.push({
        instanceId: item.instanceId,
        type: item.type,
        order: item.order,
        config: {
          name: whyBuy.name || "Why Buy From Sathya?",
          kicker: whyBuy.kicker || "THE OMNICHANNEL ADVANTAGE",
          subtitle: whyBuy.subtitle || "",
          items,
        },
      });
    } else if (item.type === COMPONENT_TYPES.DEAL_OF_THE_DAY) {
      let deal = null;
      if (item.configId) {
        deal = await HomeDealOfTheDay.findById(item.configId).lean();
      }
      if (!deal) {
        deal = await HomeDealOfTheDay.findOne({
          instanceId: item.instanceId,
        }).lean();
      }
      if (!deal || !isDealLive(deal)) continue;

      const product = await enrichDealProduct(deal);
      if (!product) continue;

      const config = buildStorefrontDealConfig(deal, product);
      if (!config) continue;

      components.push({
        instanceId: item.instanceId,
        type: item.type,
        order: item.order,
        config,
      });
    } else if (item.type === COMPONENT_TYPES.TRENDING_VIDEOS) {
      const reg = String(targetRegion || "all").toLowerCase();
      let query = { status: "Active" };
      if (reg && reg !== "all") {
        query.$or = [
          { state: reg },
          { state: "all" },
          { state: { $exists: false } },
          { state: null },
          { state: "" },
        ];
      }

      const videoCards = await VideoCard.find(query)
        .sort({ createdAt: -1 })
        .lean();

      components.push({
        instanceId: item.instanceId,
        type: item.type,
        order: item.order,
        config: {
          title: item.title || "Instagram Feed",
          videos: JSON.parse(JSON.stringify(videoCards || [])),
        },
      });
    } else if (
      item.type === COMPONENT_TYPES.HERO_GRID_BIG_LEFT ||
      item.type === COMPONENT_TYPES.HERO_GRID_BIG_RIGHT
    ) {
      // Hero Grid layouts now live inside Top Banner carousel slides; do not render at page bottom.
      continue;
    }
  }

  return {
    success: true,
    hasDesign: components.length > 0,
    components,
    page,
  };
}
