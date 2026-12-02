"use client";

import React from "react";
import { IoShieldCheckmarkOutline, IoReloadOutline } from "react-icons/io5";

/**
 * Clean, minimal trust strip near Buy Now / Add to Cart on PDP.
 */
export default function PdpTrustBadges({ className = "" }) {
  const badges = [
    { icon: IoShieldCheckmarkOutline, label: "Secure Pay", iconClass: "text-emerald-600" },
    { icon: IoReloadOutline, label: "Easy Returns", iconClass: "text-[#d72828]" },
  ];

  const handleReadMore = () => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("openPdpReturnPolicy"));
    }
  };

  return (
    <div
      className={`rounded-lg bg-gray-50/80 border border-gray-100 px-3 py-2 space-y-1.5 ${className}`}
      aria-label="Shopping trust guarantees"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] sm:text-xs text-gray-800">
        {badges.map(({ icon: BadgeIcon, label, iconClass }) => (
          <div key={label} className="flex items-center gap-1.5 whitespace-nowrap">
            <BadgeIcon className={`w-3.5 h-3.5 shrink-0 ${iconClass}`} aria-hidden="true" />
            <span className="font-medium">{label}</span>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2 pt-1 border-t border-gray-200/60 text-[10.5px] sm:text-[11px] text-gray-500">
        <span>Replacement varies by product</span>
        <button
          type="button"
          onClick={handleReadMore}
          className="font-semibold text-[#d72828] hover:underline shrink-0 cursor-pointer whitespace-nowrap"
        >
          Read more →
        </button>
      </div>
    </div>
  );
}
