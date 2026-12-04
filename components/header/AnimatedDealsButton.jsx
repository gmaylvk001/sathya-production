"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  IoFlame,
  IoFlash,
  IoPricetag,
  IoSparkles,
} from "react-icons/io5";
import { TbPercentage } from "react-icons/tb";

const ICON_MAP = {
  flame: IoFlame,
  bolt: IoFlash,
  tag: IoPricetag,
  sparkles: IoSparkles,
  percent: TbPercentage,
};

function isWithinSchedule(startDate, endDate, nowMs) {
  if (startDate) {
    const startMs = Date.parse(startDate);
    if (Number.isFinite(startMs) && nowMs < startMs) return false;
  }
  if (endDate) {
    const endMs = Date.parse(endDate);
    if (Number.isFinite(endMs) && nowMs > endMs) return false;
  }
  return true;
}

/**
 * Premium Animated Deals Button controlled by Header Builder settings.
 * Supports admin-configured text, gradient/solid colors, icon, animation style,
 * notification dot, redirect URL, and optional promotional start/end schedule.
 */
export default function AnimatedDealsButton({
  deals,
  fallbackLabel = "Deals",
  fallbackUrl = "/deals-offer",
  compact = false,
  variant = "pill",
  className = "",
  onMouseEnter,
  ignoreSchedule = false,
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const enabled = deals?.enabled !== false;
  if (!enabled) return null;

  const text = (deals?.text || fallbackLabel || "").trim();
  if (!text) return null;

  const startDate = deals?.start_date || "";
  const endDate = deals?.end_date || "";
  if (!ignoreSchedule && mounted && (startDate || endDate)) {
    if (!isWithinSchedule(startDate, endDate, Date.now())) {
      return null;
    }
  }

  const href = (deals?.url || fallbackUrl || "/deals-offer").trim() || "/deals-offer";
  const isExternal = /^https?:\/\//i.test(href);
  const IconComp = ICON_MAP[deals?.icon] || IoFlame;

  const bgStart = deals?.bg_start || "#06b6d4";
  const bgEnd = deals?.bg_end || "#2563eb";
  const isGradient = deals?.bg_type !== "solid";
  const textColor = deals?.text_color || "#ffffff";

  const animEnabled = deals?.animation_enabled !== false;
  const animStyle = deals?.animation_style || "gradient_flow";
  const showShine =
    animEnabled &&
    (animStyle === "shimmer_pulse" ||
      animStyle === "float_shimmer" ||
      animStyle === "gradient_flow");

  const isBar = variant === "bar";
  const animClass = animEnabled ? `hdr-deals-anim-${animStyle}` : "";
  const sizeClass = isBar
    ? "h-full min-w-[140px] sm:min-w-[165px] px-5 xl:px-6 gap-2 text-sm sm:text-[15px]"
    : compact
      ? "h-[26px] px-2.5 gap-1 text-[10.5px]"
      : "h-[28px] px-3.5 gap-1.5 text-[11px] xl:text-xs";

  const styleObj = {
    backgroundImage: isGradient
      ? `linear-gradient(135deg, ${bgStart} 0%, ${bgEnd} 100%)`
      : "none",
    backgroundColor: bgStart,
    color: textColor,
  };

  const iconClass = isBar
    ? "w-4 h-4 shrink-0"
    : compact
      ? "w-3 h-3 shrink-0"
      : "w-3.5 h-3.5 shrink-0";

  const innerContent = (
    <>
      <IconComp className={iconClass} aria-hidden="true" />
      <span className="relative z-[2] leading-none">{text}</span>
      {deals?.show_dot !== false && (
        <span className="hdr-deals-dot relative z-[2]" aria-hidden="true">
          {animEnabled && <span className="hdr-deals-dot-ping" />}
        </span>
      )}
    </>
  );

  const combinedClass = `hdr-deals-btn ${isBar ? "hdr-deals-btn-bar rounded-none" : "rounded-full"} ${showShine ? "hdr-deals-shine" : ""} ${animClass} ${sizeClass} ${className}`;

  if (isExternal) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={text}
        onMouseEnter={onMouseEnter}
        className={combinedClass}
        style={styleObj}
      >
        {innerContent}
      </a>
    );
  }

  return (
    <Link
      href={href}
      aria-label={text}
      onMouseEnter={onMouseEnter}
      className={combinedClass}
      style={styleObj}
    >
      {innerContent}
    </Link>
  );
}
