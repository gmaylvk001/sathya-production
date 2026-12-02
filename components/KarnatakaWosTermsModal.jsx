"use client";

import { useState, useEffect } from "react";
import { useRegion } from "@/context/RegionContext";
import { KARNATAKA_WOS_TERMS_TEXT } from "@/lib/karnatakaWosTerms";

/**
 * Site-wide modal when switching to a Karnataka pincode/region.
 * User must tick the checkbox and accept; Cancel keeps the previous location.
 */
export default function KarnatakaWosTermsModal() {
  const {
    isKarnatakaWosModalOpen,
    acceptKarnatakaWosTerms,
    cancelKarnatakaWosTerms,
    pendingKarnatakaLocation,
  } = useRegion();

  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (isKarnatakaWosModalOpen) setChecked(false);
  }, [isKarnatakaWosModalOpen]);

  useEffect(() => {
    if (!isKarnatakaWosModalOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") cancelKarnatakaWosTerms?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isKarnatakaWosModalOpen, cancelKarnatakaWosTerms]);

  if (!isKarnatakaWosModalOpen) return null;

  const pinLabel = pendingKarnatakaLocation?.locData?.pincode || "";
  const cityLabel = pendingKarnatakaLocation?.locData?.city || "";

  return (
    <div
      className="fixed inset-0 z-[100000] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="karnataka-wos-title"
    >
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden">
        <div className="px-5 pt-5 pb-3 border-b border-gray-100">
          <h2
            id="karnataka-wos-title"
            className="text-lg font-bold text-gray-900"
          >
            Karnataka delivery notice
          </h2>
          {(pinLabel || cityLabel) && (
            <p className="mt-1 text-xs text-gray-500">
              Location{pinLabel ? `: ${pinLabel}` : ""}
              {cityLabel
                ? `${pinLabel ? " · " : ": "}${String(cityLabel)
                    .charAt(0)
                    .toUpperCase()}${String(cityLabel).slice(1)}`
                : ""}
              {" · Karnataka"}
            </p>
          )}
        </div>

        <div className="px-5 py-4 space-y-4">
          <p className="text-sm text-gray-700 leading-relaxed">
            {KARNATAKA_WOS_TERMS_TEXT}
          </p>

          <label className="flex items-start gap-3 cursor-pointer select-none rounded-xl border border-gray-200 bg-gray-50/80 p-3 hover:border-red-200 transition-colors">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-gray-300 text-[#d72828] focus:ring-[#d72828]"
            />
            <span className="text-sm text-gray-800 leading-snug">
              I have read and agree to the above terms and conditions.
            </span>
          </label>
        </div>

        <div className="px-5 pb-5 pt-1 flex flex-col-reverse sm:flex-row gap-2.5 sm:justify-end">
          <button
            type="button"
            onClick={() => cancelKarnatakaWosTerms?.()}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-gray-300 text-sm font-semibold text-gray-700 bg-white hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!checked}
            onClick={() => acceptKarnatakaWosTerms?.()}
            className={`w-full sm:w-auto px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
              checked
                ? "bg-[#d72828] text-white hover:bg-[#b91c1c]"
                : "bg-gray-200 text-gray-500 cursor-not-allowed"
            }`}
          >
            Agree & continue
          </button>
        </div>
      </div>
    </div>
  );
}
