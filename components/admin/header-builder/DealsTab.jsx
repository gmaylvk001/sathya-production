"use client";

import React from "react";
import {
  IoFlame,
  IoFlash,
  IoPricetag,
  IoSparkles,
} from "react-icons/io5";
import { TbPercentage } from "react-icons/tb";
import ColorField from "./ColorField";
import AnimatedDealsButton from "@/components/header/AnimatedDealsButton";
import { buildMenuBackgroundCss, DEFAULT_HEADER_SETTINGS } from "@/lib/headerSettings";

const TEXT_PRESETS = ["Deals", "Hot Deals", "Today's Offers", "Special Offers", "Flash Deals"];

const ICON_OPTIONS = [
  { id: "flame", label: "Flame", Icon: IoFlame },
  { id: "bolt", label: "Flash", Icon: IoFlash },
  { id: "tag", label: "Tag", Icon: IoPricetag },
  { id: "sparkles", label: "Sparkles", Icon: IoSparkles },
  { id: "percent", label: "Percent", Icon: TbPercentage },
];

const ANIMATION_STYLES = [
  { id: "shimmer_pulse", label: "Shimmer + Pulse", desc: "Light sweep with soft glow pulse" },
  { id: "glow_pulse", label: "Glow Pulse", desc: "Smooth breathing shadow glow" },
  { id: "float_shimmer", label: "Float + Shimmer", desc: "Gentle floating motion with sweep" },
  { id: "gradient_flow", label: "Gradient Flow", desc: "Animated gradient shift with sweep" },
];

const COLOR_PRESETS = [
  { name: "Cool Cyan-Blue", bg_start: "#06b6d4", bg_end: "#2563eb", text_color: "#ffffff" },
  { name: "Electric Violet", bg_start: "#7c3aed", bg_end: "#06b6d4", text_color: "#ffffff" },
  { name: "Amber Gold", bg_start: "#fbbf24", bg_end: "#f97316", text_color: "#111827" },
  { name: "Emerald Mint", bg_start: "#10b981", bg_end: "#0d9488", text_color: "#ffffff" },
];

function Switch({ label, helper, checked, onChange }) {
  return (
    <label className="flex items-center justify-between gap-4 p-3 rounded-xl border border-gray-200 bg-white hover:border-gray-300 cursor-pointer transition-colors">
      <div>
        <div className="text-xs font-bold text-gray-900">{label}</div>
        {helper && <div className="text-[11px] text-gray-500 mt-0.5">{helper}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={Boolean(checked)}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${checked ? "bg-red-600" : "bg-gray-300"
          }`}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${checked ? "translate-x-5" : "translate-x-0"
            }`}
        />
      </button>
    </label>
  );
}

export default function DealsTab({ settings, onChange }) {
  const deals = { ...DEFAULT_HEADER_SETTINGS.deals, ...(settings.deals || {}) };
  const menuBg = buildMenuBackgroundCss(settings.menu);

  const updateDeals = (patch) => {
    const nextDeals = { ...deals, ...patch };
    const nextShow = { ...(settings.main?.show || {}), deals: nextDeals.enabled };
    onChange({
      ...settings,
      deals: nextDeals,
      main: { ...settings.main, show: nextShow },
      topbar: {
        ...settings.topbar,
        deals_label: nextDeals.text,
        deals_link: nextDeals.url,
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Preview Card */}
      <div className="p-4 rounded-2xl border border-gray-200 bg-white space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-gray-900">Deals Button Preview</h3>
            <p className="text-xs text-gray-500">
              Previewed on your current menu bar background (shown after nav items in Modern header).
            </p>
          </div>
          {!deals.enabled && (
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-gray-100 text-gray-600">
              Disabled
            </span>
          )}
        </div>
        <div
          className="rounded-xl px-4 h-[42px] flex items-center justify-between gap-4 border border-gray-200 overflow-hidden"
          style={{ background: menuBg }}
        >
          <div className="flex items-center gap-4 text-xs font-semibold opacity-85" style={{ color: settings.menu?.text_color || "#ffffff" }}>
            <span>TV &amp; Audio</span>
            <span>Appliances</span>
            <span>Blogs</span>
          </div>
          <div className="h-full flex items-center shrink-0">
            <AnimatedDealsButton deals={deals} variant="bar" ignoreSchedule />
            {!deals.enabled && (
              <span className="text-[11px] text-white/80 font-medium">Hidden on storefront</span>
            )}
          </div>
        </div>
      </div>

      {/* Enable & Basic Content */}
      <div className="p-4 rounded-2xl border border-gray-200 bg-white space-y-4">
        <Switch
          label="Enable Animated Deals Button"
          helper="Show or hide the Deals button across desktop, tablet, and mobile headers"
          checked={deals.enabled !== false}
          onChange={(val) => updateDeals({ enabled: val })}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-gray-700">Button Text</label>
            <input
              type="text"
              maxLength={32}
              value={deals.text || ""}
              onChange={(e) => updateDeals({ text: e.target.value })}
              placeholder="Deals"
              className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 outline-none"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {TEXT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => updateDeals({ text: preset })}
                  className={`px-2 py-0.5 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${deals.text === preset
                      ? "bg-red-50 text-red-700 border-red-300 font-semibold"
                      : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                    }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-gray-700">Redirect URL</label>
            <input
              type="text"
              value={deals.url || ""}
              onChange={(e) => updateDeals({ url: e.target.value })}
              placeholder="/deals-offer"
              className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 outline-none"
            />
            <p className="text-[11px] text-gray-400">
              Relative path (e.g. /deals-offer) or full https:// URL
            </p>
          </div>
        </div>

        {/* Icon Picker */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-gray-700">Button Icon</label>
          <div className="flex flex-wrap gap-2">
            {ICON_OPTIONS.map(({ id, label, Icon }) => {
              const active = (deals.icon || "flame") === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => updateDeals({ icon: id })}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${active
                      ? "bg-red-600 text-white border-red-600 shadow-xs"
                      : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                    }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Colors */}
      <div className="p-4 rounded-2xl border border-gray-200 bg-white space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-gray-900">Colors &amp; Background</h3>
            <p className="text-xs text-gray-500">Customize gradient or solid background and text color.</p>
          </div>
          <div className="inline-flex rounded-xl border border-gray-200 p-0.5 bg-gray-50">
            {[
              { id: "gradient", label: "Gradient" },
              { id: "solid", label: "Solid" },
            ].map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => updateDeals({ bg_type: mode.id })}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${(deals.bg_type || "gradient") === mode.id
                    ? "bg-white text-gray-900 shadow-xs"
                    : "text-gray-600 hover:text-gray-900"
                  }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {COLOR_PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() =>
                updateDeals({
                  bg_type: "gradient",
                  bg_start: preset.bg_start,
                  bg_end: preset.bg_end,
                  text_color: preset.text_color,
                })
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-700 cursor-pointer"
            >
              <span
                className="w-3 h-3 rounded-full border border-black/10"
                style={{ background: `linear-gradient(135deg, ${preset.bg_start}, ${preset.bg_end})` }}
              />
              {preset.name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ColorField
            label={deals.bg_type === "solid" ? "Background Color" : "Gradient Start"}
            value={deals.bg_start}
            onChange={(v) => updateDeals({ bg_start: v })}
          />
          {deals.bg_type !== "solid" && (
            <ColorField
              label="Gradient End"
              value={deals.bg_end}
              onChange={(v) => updateDeals({ bg_end: v })}
            />
          )}
          <ColorField
            label="Text &amp; Icon Color"
            value={deals.text_color}
            onChange={(v) => updateDeals({ text_color: v })}
          />
        </div>
      </div>

      {/* Animation Settings */}
      <div className="p-4 rounded-2xl border border-gray-200 bg-white space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Switch
            label="Enable Animations"
            helper="Light sweep, subtle pulse/float, and animated indicator dot"
            checked={deals.animation_enabled !== false}
            onChange={(val) => updateDeals({ animation_enabled: val })}
          />
          <Switch
            label="Show Offer Indicator Dot"
            helper="Small glowing dot inside the Deals pill"
            checked={deals.show_dot !== false}
            onChange={(val) => updateDeals({ show_dot: val })}
          />
        </div>

        {deals.animation_enabled !== false && (
          <div className="space-y-2">
            <label className="text-xs font-semibold text-gray-700">Animation Style</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ANIMATION_STYLES.map((style) => {
                const active = (deals.animation_style || "shimmer_pulse") === style.id;
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => updateDeals({ animation_style: style.id })}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${active
                        ? "border-red-500 bg-red-50/50 ring-1 ring-red-500"
                        : "border-gray-200 bg-white hover:border-gray-300"
                      }`}
                  >
                    <div className="text-xs font-bold text-gray-900">{style.label}</div>
                    <div className="text-[11px] text-gray-500 mt-0.5">{style.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Promotional Schedule */}
      <div className="p-4 rounded-2xl border border-gray-200 bg-white space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-gray-900">Promotional Schedule (Optional)</h3>
            <p className="text-xs text-gray-500">
              Leave blank to show always, or set start/end dates to auto-show &amp; auto-hide.
            </p>
          </div>
          {(deals.start_date || deals.end_date) && (
            <button
              type="button"
              onClick={() => updateDeals({ start_date: "", end_date: "" })}
              className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
            >
              Clear schedule
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-gray-700">Start Date &amp; Time</label>
            <input
              type="datetime-local"
              value={deals.start_date || ""}
              onChange={(e) => updateDeals({ start_date: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-gray-700">End Date &amp; Time</label>
            <input
              type="datetime-local"
              value={deals.end_date || ""}
              onChange={(e) => updateDeals({ end_date: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 outline-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
