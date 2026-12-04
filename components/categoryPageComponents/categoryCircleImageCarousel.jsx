"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  getBadgeClasses,
  getCardShapeConfig,
  getOuterCardShapeConfig,
} from "@/lib/categoryCardShapes";

function resolveItemHref(item) {
  const target = String(item?.slug || item?.url || item?.link || item?.href || "").trim();
  if (!target) return "#";
  try {
    if (/^https?:\/\//i.test(target)) {
      const parsed = new URL(target);
      if (
        parsed.hostname === "localhost" ||
        parsed.hostname === "127.0.0.1" ||
        parsed.hostname === "16.113.88.134" ||
        parsed.hostname.includes("sathya")
      ) {
        return (parsed.pathname + parsed.search + parsed.hash).replace(/\/+/g, "/");
      }
      return target;
    }
  } catch (e) {}
  if (target.startsWith("/")) return target.replace(/\/+/g, "/");
  return `/${target.replace(/^\/+/, "")}`;
}

export default function CategoryCircleImageCarousel({ config }) {
  const rawItems = (config?.items || []).filter((i) => i?.image && i?.isActive !== false);

  const items = useMemo(() => {
    const seen = new Set();
    return rawItems.filter((item) => {
      const slugKey = String(item?.slug || item?.url || "")
        .toLowerCase()
        .trim()
        .replace(/^https?:\/\/[^\/]+/i, "")
        .replace(/\/+/g, "/")
        .replace(/\/$/, "");

      const nameKey = String(item?.title || item?.imageName || item?.name || "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]/g, "");

      const isTv =
        slugKey.includes("television") ||
        slugKey.includes("/tv") ||
        nameKey === "tv" ||
        nameKey === "ledtv" ||
        nameKey.includes("television");

      const normalizedKey = isTv ? "category-television" : (slugKey || nameKey);

      if (!normalizedKey) return true;

      if (
        seen.has(normalizedKey) ||
        (slugKey && seen.has(slugKey)) ||
        (nameKey && seen.has(nameKey))
      ) {
        return false;
      }

      seen.add(normalizedKey);
      if (slugKey) seen.add(slugKey);
      if (nameKey) seen.add(nameKey);
      return true;
    });
  }, [rawItems]);

  const rawName = String(config?.name || "Best Price In the Market").trim();
  const mainHeading = rawName.replace(/\.+$/, "") || "Best Price In the Market";
  const kicker = String(config?.kicker || "").trim();
  const outerShapeCfg = getOuterCardShapeConfig(config?.cardShape || "rounded-card");
  const outerCardBg = config?.cardBgColor || "#f3f4f6";
  const shapeCfg = getCardShapeConfig(config?.shape || "rounded-rect");
  const defaultBg = config?.bgColor || "#ffffff";

  const [liveByCatId, setLiveByCatId] = useState({});

  useEffect(() => {
    const catIds = [...new Set(items.map((it) => it.categoryId).filter(Boolean))];
    if (!catIds.length) return;
    let cancelled = false;

    fetch(
      `/api/category-circle-image-carousel?enrichCategoryIds=${encodeURIComponent(
        catIds.join(",")
      )}`,
      { cache: "no-store" }
    )
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && data?.success && data.byCategoryId) {
          setLiveByCatId(data.byCategoryId);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [items]);

  if (!items.length) return null;

  return (
    <section className="w-full mb-8 bg-white py-4">
      <div className="w-full px-4 sm:px-6">
        {/* Heading */}
        <div className="mb-4 sm:mb-6 px-1">
          {kicker && (
            <p className="text-[11px] sm:text-xs font-bold text-[#b91c1c] tracking-wider uppercase mb-1">
              {kicker}
            </p>
          )}
          <h2 className="text-lg sm:text-xl md:text-2xl font-bold text-[#d72828] tracking-tight flex items-baseline flex-wrap gap-x-2 gap-y-0.5">
            <span className="text-[#d72828]">{mainHeading}.</span>
            {!kicker && (
              <span className="text-sm sm:text-base md:text-lg font-medium text-gray-500">
                Shop by category.
              </span>
            )}
          </h2>
        </div>

        {/* Cards Grid: Outer Card -> Inner Shaped BG -> PNG Image -> Badge -> Title -> Subtitle */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4 md:gap-5">
          {items.map((item, idx) => {
            const href = resolveItemHref(item);
            const isExternal = /^https?:\/\//i.test(href);
            const categoryTitle = item.title || item.imageName || item.name || "Category";
            const cardBg = item.bgColor || defaultBg;
            const badgeClass = getBadgeClasses(item.badgeColor || "red");
            const liveMeta = item.categoryId ? liveByCatId[item.categoryId] : null;
            const effectiveStartingPrice =
              liveMeta !== undefined && liveMeta !== null
                ? liveMeta.startingPrice
                : item.startingPrice;
            const dynamicBadgeText =
              effectiveStartingPrice && Number(effectiveStartingPrice) > 2000
                ? `Starting ₹${Number(effectiveStartingPrice).toLocaleString("en-IN")}`
                : "";
            const subtitleText =
              (liveMeta?.childCategoriesText || "") ||
              item.childCategoriesText ||
              item.subtitle ||
              "";

            const cardClasses = outerShapeCfg.noCard
              ? "group/card flex flex-col items-center w-full text-center transition-all duration-300 no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d62828]"
              : `group/card flex flex-col items-center w-full ${outerShapeCfg.className} p-3 sm:p-4 text-center border border-transparent hover:border-gray-200/90 hover:!bg-white hover:shadow-lg transition-all duration-300 no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d62828]`;

            const cardStyle = outerShapeCfg.noCard
              ? undefined
              : { backgroundColor: outerCardBg };

            const cardContent = (
              <>
                {/* Inner Shaped & Colored PNG Container */}
                <div
                  className={`w-full ${shapeCfg.containerClass} ${
                    shapeCfg.clipPath ? "" : "border border-gray-100/80 shadow-2xs"
                  } flex items-center justify-center p-3 relative overflow-hidden mb-3 group-hover/card:scale-[1.02] transition-transform duration-300`}
                  style={{
                    backgroundColor: cardBg,
                    clipPath: shapeCfg.clipPath,
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image}
                    alt={categoryTitle}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    onError={(e) => {
                      if (!e.target.dataset.triedFallback) {
                        e.target.dataset.triedFallback = "true";
                        e.target.src = "/favicon.webp";
                        e.target.className = "w-16 h-16 opacity-40 object-contain";
                      }
                    }}
                    className="w-full h-full object-contain max-h-24 sm:max-h-28 select-none pointer-events-none transition-transform duration-300 group-hover/card:scale-105"
                  />
                </div>

                {/* Dynamic Starting Price Pill Badge */}
                {dynamicBadgeText ? (
                  <span
                    className={`inline-flex items-center justify-center px-3 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold tracking-tight shadow-2xs mb-2 ${badgeClass}`}
                  >
                    {dynamicBadgeText}
                  </span>
                ) : null}

                {/* Bold Category Title */}
                <h3 className="text-sm sm:text-base font-bold text-[#111827] group-hover/card:text-[#d72828] transition-colors leading-snug line-clamp-1 w-full px-1">
                  {categoryTitle}
                </h3>

                {/* Child Categories Subtitle */}
                {subtitleText && (
                  <p className="text-[11px] sm:text-xs text-gray-500 mt-1 line-clamp-1 font-normal w-full px-1">
                    {subtitleText}
                  </p>
                )}
              </>
            );

            if (isExternal) {
              return (
                <a
                  key={item._id || idx}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cardClasses}
                  style={cardStyle}
                >
                  {cardContent}
                </a>
              );
            }

            return (
              <Link
                key={item._id || idx}
                href={href}
                className={cardClasses}
                style={cardStyle}
              >
                {cardContent}
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
