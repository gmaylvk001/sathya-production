import React from "react";
import { getDiscountInfo } from "@/lib/discountHelper";

export default function PriceBlock({
  price,
  mrp,
  priceClass,
  className = "",
}) {
  const safePrice = Number(price) || 0;
  const safeMrp = Number(mrp) || 0;

  const { discountPercent, showDiscount } = getDiscountInfo(safeMrp, safePrice);

  const formatter = new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  });

  const formattedPrice = formatter.format(Math.round(safePrice));
  const formattedMrp = formatter.format(Math.round(safeMrp));
  const savings = Math.max(0, safeMrp - safePrice);
  const formattedSavings = formatter.format(Math.round(savings));

  // High-value / 6-figure prices (>= ₹1,00,000) only scale down on small mobile cards;
  // on desktop (md+) selling price stays fixed at 20px.
  const isLargePrice = safePrice >= 100000 || safeMrp >= 100000;

  let resolvedPriceClass = "text-[13px] sm:text-[15px] md:text-[20px]";
  if (priceClass && priceClass.includes("text-xs")) {
    resolvedPriceClass = "text-[11.5px] sm:text-xs md:text-[20px]";
  } else if (isLargePrice) {
    resolvedPriceClass = "text-[12px] sm:text-[14px] md:text-[20px]";
  }

  const resolvedMrpClass = isLargePrice
    ? "text-[9px] sm:text-[11px] md:text-[12px]"
    : "text-[10px] sm:text-[11px] md:text-[13px]";

  const resolvedSavingsClass = "text-[10px] sm:text-[11px] md:text-xs";

  const hasSavings = showDiscount && savings > 0;

  return (
    <div className={`flex flex-col mb-1.5 min-h-[34px] md:min-h-[46px] ${className}`}>
      {/* Line 1: Selling Price (fixed 20px on desktop) + Original MRP */}
      <div className="flex items-baseline gap-x-1.5 md:gap-x-2 leading-tight flex-nowrap whitespace-nowrap overflow-hidden">
        <span className={`font-bold text-gray-900 shrink-0 tracking-tight ${resolvedPriceClass}`}>
          ₹{formattedPrice}
        </span>

        {hasSavings && (
          <span className={`text-gray-400 line-through shrink-0 font-normal ${resolvedMrpClass}`}>
            ₹{formattedMrp}
          </span>
        )}
      </div>

      {/* Line 2: Savings below selling price */}
      {hasSavings && (
        <span className={`font-semibold text-[#d72828] leading-tight mt-0.5 whitespace-nowrap truncate ${resolvedSavingsClass}`}>
          Save ₹{formattedSavings}
        </span>
      )}
    </div>
  );
}
