"use client";

import { useEffect, useState } from "react";
import { Icon } from "@iconify/react";
import {
  OUTER_CARD_SHAPES,
  CARD_SHAPES,
  BG_COLOR_PRESETS,
  BADGE_COLOR_OPTIONS,
  PNG_IMAGE_ACCEPT,
  PNG_IMAGE_ACCEPT_HINT,
  consumePngImage,
  getOuterCardShapeConfig,
  getCardShapeConfig,
  getBadgeClasses,
} from "@/lib/categoryCardShapes";

const emptyItem = () => ({
  categoryId: "",
  image: "",
  imageFile: null,
  imagePreview: "",
  imageName: "",
  subtitle: "",
  badgeText: "",
  badgeColor: "red",
  bgColor: "",
  slug: "",
  isActive: true,
});

export default function CircleImageCarouselConfigForm({
  pageId,
  instanceId,
  setLabel,
  existingSets = [],
  onAddNew,
  onEditSet,
  onDeleteSet,
  onBackToList,
  onSaved,
  apiBase = "/api/category-circle-image-carousel",
}) {
  const isListMode = !instanceId;
  const [name, setName] = useState("");
  const [kicker, setKicker] = useState("");
  const [cardShape, setCardShape] = useState("rounded-card");
  const [cardBgColor, setCardBgColor] = useState("#f3f4f6");
  const [shape, setShape] = useState("rounded-rect");
  const [bgColor, setBgColor] = useState("#ffffff");
  const [status, setStatus] = useState("active");
  const [items, setItems] = useState([emptyItem()]);
  const [loading, setLoading] = useState(!isListMode);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState("");
  const [allCategories, setAllCategories] = useState([]);
  const [startingPricesByCatId, setStartingPricesByCatId] = useState({});

  const fetchStartingPriceForCategory = async (catId, cardIndex = null) => {
    if (!catId) return;
    try {
      const res = await fetch(`${apiBase}?startingPriceFor=${encodeURIComponent(catId)}`);
      const data = await res.json();
      if (data?.success) {
        setStartingPricesByCatId((prev) => ({
          ...prev,
          [catId]: data.startingPrice ?? null,
        }));
        if (data.childCategoriesText && cardIndex !== null) {
          setItems((prev) =>
            prev.map((it, i) =>
              i === cardIndex && it.categoryId === catId && !it.subtitle
                ? { ...it, subtitle: data.childCategoriesText }
                : it
            )
          );
        }
      }
    } catch {}
  };

  useEffect(() => {
    fetch("/api/categories/hierarchy")
      .then((r) => r.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.categories)) {
          setAllCategories(data.categories);
        }
      })
      .catch(() => {});
  }, []);

  const categoryById = new Map(allCategories.map((c) => [String(c._id), c]));
  const childrenByParentId = new Map();
  for (const c of allCategories) {
    const pid = c.parentid && c.parentid !== "none" ? String(c.parentid) : "none";
    if (!childrenByParentId.has(pid)) childrenByParentId.set(pid, []);
    childrenByParentId.get(pid).push(c);
  }
  // Top-level parents have no parentid (or "none"); subcategories are direct children of top-level parents
  const topLevelIds = new Set(
    allCategories
      .filter((c) => !c.parentid || c.parentid === "none")
      .map((c) => String(c._id))
  );
  const subcategoryOptions = allCategories.filter(
    (c) => c.parentid && c.parentid !== "none" && topLevelIds.has(String(c.parentid))
  );

  const handleDeleteSet = async (setInstanceId, label) => {
    if (
      !window.confirm(
        `Delete "${label || "this set"}"? This cannot be undone.`
      )
    ) {
      return;
    }
    setDeletingId(setInstanceId);
    setError("");
    try {
      const res = await fetch(
        `${apiBase}?instanceId=${encodeURIComponent(setInstanceId)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!data.success) throw new Error(data.message || "Delete failed");
      onDeleteSet?.(setInstanceId);
    } catch (e) {
      setError(e.message);
    } finally {
      setDeletingId(null);
    }
  };

  useEffect(() => {
    if (!instanceId) {
      setLoading(false);
      return;
    }
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await fetch(`${apiBase}?instanceId=${instanceId}`);
        const data = await res.json();
        if (data.success && data.data) {
          setName(data.data.name || "");
          setKicker(data.data.kicker || "");
          setCardShape(data.data.cardShape || "rounded-card");
          setCardBgColor(data.data.cardBgColor || "#f3f4f6");
          setShape(data.data.shape || "rounded-rect");
          setBgColor(data.data.bgColor || "#ffffff");
          setStatus(data.data.status || "active");
          const rows = data.data.items || [];
          setItems(
            rows.length
              ? rows.map((it) => ({
                  categoryId: it.categoryId || "",
                  image: it.image || "",
                  imageFile: null,
                  imagePreview: it.image || "",
                  imageName: it.title || it.imageName || "",
                  subtitle: it.subtitle || "",
                  badgeText: it.badgeText || "",
                  badgeColor: it.badgeColor || "red",
                  bgColor: it.bgColor || "",
                  slug: it.slug || it.url || "",
                  isActive: it.isActive !== false,
                }))
              : [emptyItem()]
          );
          rows.forEach((it, i) => {
            if (it.categoryId) fetchStartingPriceForCategory(String(it.categoryId), i);
          });
        } else {
          setName("");
          setKicker("");
          setCardShape("rounded-card");
          setCardBgColor("#f3f4f6");
          setShape("rounded-rect");
          setBgColor("#ffffff");
          setItems([emptyItem()]);
          setStatus("active");
        }
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [instanceId, apiBase]);

  const updateItem = (index, patch) => {
    setItems((prev) =>
      prev.map((it, i) => (i === index ? { ...it, ...patch } : it))
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError("");
    if (!name.trim()) {
      setError(
        "Section Title is required (displayed as the main heading on the storefront)."
      );
      return;
    }
    for (let i = 0; i < items.length; i++) {
      if (!items[i].imageFile && !items[i].image) {
        setError(`Card #${i + 1}: Image (PNG, WebP, or AVIF) is required.`);
        return;
      }
      if (!items[i].categoryId && !items[i].imageName.trim()) {
        setError(`Card #${i + 1}: Please select a subcategory.`);
        return;
      }
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("instanceId", instanceId);
      fd.append("pageId", pageId);
      fd.append("name", name.trim());
      fd.append("kicker", kicker.trim());
      fd.append("cardShape", cardShape);
      fd.append("cardBgColor", cardBgColor || "#f3f4f6");
      fd.append("shape", shape);
      fd.append("bgColor", bgColor || "#ffffff");
      fd.append("status", status);
      fd.append(
        "itemsMeta",
        JSON.stringify(
          items.map((it, i) => ({
            categoryId: it.categoryId || "",
            image: it.image || "",
            imageName: it.imageName.trim(),
            title: it.imageName.trim(),
            subtitle: it.subtitle.trim(),
            badgeText: "",
            badgeColor: it.badgeColor || "red",
            bgColor: it.bgColor.trim(),
            slug: it.slug.trim(),
            url: it.slug.trim(),
            isActive: it.isActive !== false,
            order: i,
          }))
        )
      );
      items.forEach((it, i) => {
        if (it.imageFile) fd.append(`image_${i}`, it.imageFile);
      });

      const res = await fetch(apiBase, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message || "Save failed");
      onSaved?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const displayTitle = (setLabel || "Category Cards & Super Matrix").replace(
    /Circle Image Carousel|Category Cards Carousel/gi,
    "Category Cards & Super Matrix"
  );

  const selectedOuterCfg = getOuterCardShapeConfig(cardShape);
  const selectedShapeCfg = getCardShapeConfig(shape);

  if (isListMode) {
    return (
      <div className="bg-white rounded-xl border p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b">
          <div>
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <Icon icon="mdi:view-carousel-outline" className="text-[#ED1C24] text-xl" />
              Category Cards &amp; Super Matrix
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              Combined Category Cards &amp; Super Categories Matrix: choose card shape, background color, PNG category images, optional offer badges &amp; subtitles.
            </p>
          </div>
          <button
            type="button"
            onClick={onAddNew}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#ED1C24] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#C4161D] transition shadow-sm shrink-0"
          >
            <Icon icon="mdi:plus" className="text-lg" />
            Add New Set
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
            {error}
          </div>
        )}

        <div className="mt-6 space-y-3">
          {existingSets.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed rounded-xl bg-gray-50">
              <Icon
                icon="mdi:view-carousel-outline"
                className="mx-auto text-4xl text-gray-400 mb-2"
              />
              <p className="text-gray-500 font-medium">No category card sets added yet.</p>
              <p className="text-xs text-gray-400 mt-1">
                Click &quot;Add New Set&quot; above to create your first category cards section.
              </p>
            </div>
          ) : (
            existingSets.map((s, idx) => (
              <div
                key={s.instanceId}
                className="flex items-center justify-between p-4 rounded-xl border hover:border-[#ED1C24]/40 hover:bg-red-50/10 transition group"
              >
                <div className="flex items-center gap-3">
                  <span className="w-7 h-7 rounded-full bg-gray-100 text-gray-600 text-xs font-bold flex items-center justify-center">
                    {idx + 1}
                  </span>
                  <div>
                    <h4 className="font-semibold text-gray-900">
                      {s.title ||
                        (s.label || "Category Cards & Super Matrix").replace(
                          /Circle Image Carousel|Category Cards Carousel/gi,
                          "Category Cards & Super Matrix"
                        )}
                    </h4>
                    <p className="text-xs text-gray-400 font-mono">
                      ID: {s.instanceId}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onEditSet?.(s.instanceId)}
                    className="px-3 py-1.5 text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition"
                  >
                    Configure Cards
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === s.instanceId}
                    onClick={() => handleDeleteSet(s.instanceId, s.title || s.label)}
                    className="px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-lg transition disabled:opacity-50"
                  >
                    {deletingId === s.instanceId ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="p-12 text-center text-gray-500">
        <Icon icon="mdi:loading" className="animate-spin text-3xl mx-auto mb-2 text-[#ED1C24]" />
        Loading configuration...
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="bg-white rounded-xl border p-6 shadow-sm">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b">
        <div className="flex items-center gap-3">
          {onBackToList && (
            <button
              type="button"
              onClick={onBackToList}
              className="p-2 hover:bg-gray-100 rounded-lg text-gray-500 transition"
              title="Back to sets list"
            >
              <Icon icon="mdi:arrow-left" className="text-xl" />
            </button>
          )}
          <div>
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <Icon icon="mdi:view-carousel-outline" className="text-[#ED1C24] text-xl" />
              {displayTitle}
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Select a card shape, choose background color, and upload PNG category images with optional offer badges &amp; subtitles.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {onBackToList && (
            <button
              type="button"
              onClick={onBackToList}
              className="px-4 py-2 border rounded-lg text-sm font-medium hover:bg-gray-50 text-gray-700"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-[#ED1C24] px-5 py-2 text-sm font-semibold text-white hover:bg-[#C4161D] transition shadow-sm disabled:opacity-50"
          >
            {saving ? (
              <>
                <Icon icon="mdi:loading" className="animate-spin text-base" />
                Saving...
              </>
            ) : (
              <>
                <Icon icon="mdi:content-save" className="text-base" />
                Save Changes
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
          {error}
        </div>
      )}

      {/* Section Title, Kicker & Status */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-6 p-4 bg-gray-50 rounded-xl border">
        <div className="md:col-span-2">
          <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
            Section Heading <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Best Price In the Market"
            className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm focus:border-[#BC2121] focus:outline-none"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
            Kicker / Eyebrow (Optional)
          </label>
          <input
            type="text"
            value={kicker}
            onChange={(e) => setKicker(e.target.value)}
            placeholder="e.g. DEPARTMENT MATRIX"
            className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm focus:border-[#BC2121] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
            Status
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm focus:border-[#BC2121] focus:outline-none"
          >
            <option value="active">Active (Visible)</option>
            <option value="inactive">Inactive (Hidden)</option>
          </select>
        </div>
      </div>

      {/* Step 1, 2 & 3: Outer Card Shape, Inner Image Shape & Background Color */}
      <div className="mt-5 p-4 bg-gray-50 rounded-xl border space-y-5">
        {/* 1. Outer Card Shape & Card BG */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pb-4 border-b border-gray-200">
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
              1. Select Outer Card Shape
            </label>
            <div className="flex flex-wrap gap-2">
              {OUTER_CARD_SHAPES.map((cs) => {
                const isSelected = cardShape === cs.id;
                return (
                  <button
                    key={cs.id}
                    type="button"
                    onClick={() => setCardShape(cs.id)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition ${
                      isSelected
                        ? "border-[#ED1C24] bg-red-50 text-[#ED1C24] ring-1 ring-[#ED1C24]/30"
                        : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                    }`}
                  >
                    {cs.label}
                  </button>
                );
              })}
            </div>
          </div>

          {!selectedOuterCfg.noCard && (
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                Outer Card Background Color
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border border-gray-300 bg-white cursor-pointer">
                  <input
                    type="color"
                    value={cardBgColor || "#f3f4f6"}
                    onChange={(e) => setCardBgColor(e.target.value)}
                    className="w-5 h-5 rounded border-0 cursor-pointer p-0 bg-transparent"
                  />
                  <span className="text-xs font-mono text-gray-700 uppercase">
                    {cardBgColor || "#f3f4f6"}
                  </span>
                </label>
                {["#f3f4f6", "#ffffff", "#fbf8f3", "#fef2f2", "#eff6ff", "#ecfdf5"].map(
                  (preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCardBgColor(preset)}
                      className={`w-6 h-6 rounded-full border-2 transition ${
                        cardBgColor.toLowerCase() === preset.toLowerCase()
                          ? "border-[#ED1C24] scale-110"
                          : "border-gray-300 hover:scale-105"
                      }`}
                      style={{ backgroundColor: preset }}
                      title={preset}
                    />
                  )
                )}
              </div>
            </div>
          )}
        </div>

        {/* 2. Inner Image Shape Selector */}
        <div>
          <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2.5">
            2. Select Image Shape
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
            {CARD_SHAPES.map((s) => {
              const isSelected = shape === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setShape(s.id)}
                  className={`flex flex-col items-center justify-center gap-2 p-2.5 rounded-xl border text-center transition ${
                    isSelected
                      ? "border-[#ED1C24] bg-red-50/70 ring-2 ring-[#ED1C24]/20"
                      : "border-gray-200 bg-white hover:border-gray-300"
                  }`}
                >
                  <div className="w-10 h-10 flex items-center justify-center">
                    <div
                      className={`w-9 ${s.containerClass} border-2 ${
                        isSelected ? "border-[#ED1C24]" : "border-gray-300"
                      }`}
                      style={{
                        backgroundColor: bgColor || "#ffffff",
                        clipPath: s.clipPath,
                      }}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-semibold leading-tight ${
                      isSelected ? "text-[#ED1C24]" : "text-gray-700"
                    }`}
                  >
                    {s.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Inner Image Background Color Selector */}
        <div>
          <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
            3. Select Image Background Color
          </label>
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-gray-300 bg-white cursor-pointer">
              <input
                type="color"
                value={bgColor || "#ffffff"}
                onChange={(e) => setBgColor(e.target.value)}
                className="w-6 h-6 rounded border-0 cursor-pointer p-0 bg-transparent"
              />
              <span className="text-xs font-mono text-gray-700 uppercase">
                {bgColor || "#ffffff"}
              </span>
            </label>

            <input
              type="text"
              value={bgColor}
              onChange={(e) => setBgColor(e.target.value)}
              placeholder="#ffffff"
              className="w-28 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-mono focus:border-[#BC2121] focus:outline-none"
            />

            <div className="flex flex-wrap items-center gap-1.5 ml-1">
              {BG_COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  title={`${preset.label} (${preset.value})`}
                  onClick={() => setBgColor(preset.value)}
                  className={`w-7 h-7 rounded-full border-2 transition ${
                    bgColor.toLowerCase() === preset.value.toLowerCase()
                      ? "border-[#ED1C24] scale-110 shadow-xs"
                      : "border-gray-300 hover:scale-105"
                  }`}
                  style={{ backgroundColor: preset.value }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Step 3: PNG Image Cards */}
      <div className="mt-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
              3. Category Cards ({items.length}) — PNG, WebP, or AVIF Only
            </h3>
            <p className="text-xs text-gray-500">
              Upload PNG, WebP, or AVIF category images. Each card uses the selected shape &amp; background color (optional per-card override available).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setItems((prev) => [...prev, emptyItem()])}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#ED1C24] hover:bg-red-50 border border-red-200 rounded-lg transition"
          >
            <Icon icon="mdi:plus" />
            Add Card
          </button>
        </div>

        <div className="space-y-4">
          {items.map((item, idx) => {
            const cardBg = item.bgColor || bgColor || "#ffffff";
            return (
              <div
                key={idx}
                className="p-4 rounded-xl border border-gray-200 bg-white hover:border-gray-300 transition shadow-sm space-y-3"
              >
                {/* Card Item Header Bar */}
                <div className="flex items-center justify-between pb-2.5 border-b border-gray-100">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-500">
                    <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-700">
                      Card #{idx + 1}
                    </span>
                  </span>

                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 text-xs text-gray-600 mr-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.isActive}
                        onChange={(e) => updateItem(idx, { isActive: e.target.checked })}
                        className="rounded text-[#BC2121] focus:ring-[#BC2121]"
                      />
                      Active
                    </label>

                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => {
                        const newItems = [...items];
                        const [temp] = newItems.splice(idx, 1);
                        newItems.splice(idx - 1, 0, temp);
                        setItems(newItems);
                      }}
                      className="p-1.5 text-gray-400 hover:text-gray-700 disabled:opacity-20 transition rounded"
                      title="Move Up"
                    >
                      <Icon icon="mdi:arrow-up" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === items.length - 1}
                      onClick={() => {
                        const newItems = [...items];
                        const [temp] = newItems.splice(idx, 1);
                        newItems.splice(idx + 1, 0, temp);
                        setItems(newItems);
                      }}
                      className="p-1.5 text-gray-400 hover:text-gray-700 disabled:opacity-20 transition rounded"
                      title="Move Down"
                    >
                      <Icon icon="mdi:arrow-down" />
                    </button>

                    <button
                      type="button"
                      disabled={items.length === 1}
                      onClick={() => {
                        if (items.length > 1) {
                          setItems((prev) => prev.filter((_, i) => i !== idx));
                        }
                      }}
                      className="p-1.5 text-red-500 hover:bg-red-50 rounded transition disabled:opacity-20 ml-1"
                      title="Remove Card"
                    >
                      <Icon icon="mdi:trash-can-outline" />
                    </button>
                  </div>
                </div>

                {/* Card Body: Preview + Aligned 3-Column Fields */}
                <div className="flex flex-col md:flex-row items-start gap-5">
                  {/* Live Outer Card -> Inner Shape -> PNG Preview */}
                  <div className="flex flex-col items-center gap-2 shrink-0 self-center md:self-start">
                    <div
                      className={`w-36 p-2.5 flex flex-col items-center text-center border border-gray-200/80 ${selectedOuterCfg.className}`}
                      style={{
                        backgroundColor: selectedOuterCfg.noCard
                          ? "transparent"
                          : cardBgColor || "#f3f4f6",
                      }}
                    >
                      <div
                        className={`w-full ${selectedShapeCfg.containerClass} overflow-hidden border border-gray-200/80 shadow-2xs flex items-center justify-center relative group p-2 mb-2`}
                        style={{
                          backgroundColor: cardBg,
                          clipPath: selectedShapeCfg.clipPath,
                        }}
                      >
                        {item.imagePreview || item.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.imagePreview || item.image}
                            alt={item.imageName || `Card ${idx + 1}`}
                            className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <Icon icon="mdi:image-plus" className="text-2xl text-gray-400" />
                        )}

                        <label className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer text-white text-[10px] font-medium z-10">
                          <Icon icon="mdi:camera" className="text-base mb-0.5" />
                          PNG/WebP/AVIF
                          <input
                            type="file"
                            accept={PNG_IMAGE_ACCEPT}
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const { file: validFile, error: err } = consumePngImage(
                                file,
                                e.target
                              );
                              if (err || !validFile) return;
                              const preview = URL.createObjectURL(validFile);
                              updateItem(idx, {
                                imageFile: validFile,
                                imagePreview: preview,
                              });
                            }}
                          />
                        </label>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-bold mb-1 ${getBadgeClasses(
                          item.badgeColor
                        )}`}
                      >
                        {item.categoryId && startingPricesByCatId[item.categoryId]
                          ? `Starting ₹${Number(startingPricesByCatId[item.categoryId]).toLocaleString("en-IN")}`
                          : "Starting ₹ (Auto)"}
                      </span>
                      <span className="text-[11px] font-bold text-gray-900 line-clamp-1">
                        {item.imageName || `Card #${idx + 1}`}
                      </span>
                      {item.subtitle && (
                        <span className="text-[9px] text-gray-500 line-clamp-1">
                          {item.subtitle}
                        </span>
                      )}
                    </div>
                    <label className="text-[11px] text-[#BC2121] font-medium hover:underline cursor-pointer">
                      {item.imagePreview || item.image ? "Change Image" : "Upload Image"}
                      <input
                        type="file"
                        accept={PNG_IMAGE_ACCEPT}
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const { file: validFile, error: err } = consumePngImage(
                            file,
                            e.target
                          );
                          if (err || !validFile) return;
                          const preview = URL.createObjectURL(validFile);
                          updateItem(idx, {
                            imageFile: validFile,
                            imagePreview: preview,
                          });
                        }}
                      />
                    </label>
                  </div>

                  {/* Card Fields */}
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-3 w-full items-start">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Subcategory <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={item.categoryId || ""}
                        onChange={(e) => {
                          const selectedId = e.target.value;
                          const cat = categoryById.get(selectedId);
                          if (!cat) {
                            updateItem(idx, { categoryId: "" });
                            return;
                          }
                          const childNames = (childrenByParentId.get(String(cat._id)) || [])
                            .map((ch) => ch.category_name)
                            .filter(Boolean)
                            .join(", ");
                          updateItem(idx, {
                            categoryId: String(cat._id),
                            imageName: cat.category_name,
                            slug: cat.category_slug ? `/category/${cat.category_slug}` : item.slug,
                            subtitle: childNames,
                          });
                          fetchStartingPriceForCategory(String(cat._id), idx);
                        }}
                        className="w-full h-9 rounded-lg border border-gray-300 px-3 text-sm bg-white focus:border-[#BC2121] focus:outline-none"
                      >
                        <option value="">-- Select Subcategory --</option>
                        {subcategoryOptions.map((sub) => (
                          <option key={sub._id} value={String(sub._id)}>
                            {sub.category_name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Slug / Link URL
                      </label>
                      <input
                        type="text"
                        value={item.slug}
                        onChange={(e) => updateItem(idx, { slug: e.target.value })}
                        placeholder="e.g. /category/air-conditioner"
                        className="w-full h-9 rounded-lg border border-gray-300 px-3 text-sm focus:border-[#BC2121] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Child Categories (Auto Subtitle)
                      </label>
                      <input
                        type="text"
                        value={item.subtitle}
                        onChange={(e) => updateItem(idx, { subtitle: e.target.value })}
                        placeholder="Auto-fetched from child categories"
                        className="w-full h-9 rounded-lg border border-gray-300 px-3 text-sm bg-gray-50 focus:border-[#BC2121] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Starting Price Badge Color
                      </label>
                      <select
                        value={item.badgeColor}
                        onChange={(e) => updateItem(idx, { badgeColor: e.target.value })}
                        className="w-full h-9 rounded-lg border border-gray-300 px-3 text-sm bg-white focus:border-[#BC2121] focus:outline-none"
                      >
                        {BADGE_COLOR_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <p className="text-[10px] text-gray-400 mt-1">
                        Auto-fetches lowest price (&gt; ₹5,000 for Refrigerator, AC, Washing Machine &amp; Dishwasher; &gt; ₹4,000 for Television/TV; &gt; ₹2,000 for others).
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Image BG Override (Optional)
                      </label>
                      <div className="flex items-center gap-1.5 h-9">
                        <input
                          type="color"
                          value={item.bgColor || bgColor || "#ffffff"}
                          onChange={(e) => updateItem(idx, { bgColor: e.target.value })}
                          className="w-9 h-9 rounded-lg border border-gray-300 cursor-pointer p-0.5 bg-white shrink-0"
                        />
                        <input
                          type="text"
                          value={item.bgColor}
                          onChange={(e) => updateItem(idx, { bgColor: e.target.value })}
                          placeholder="Default"
                          className="w-full h-9 rounded-lg border border-gray-300 px-2.5 text-sm font-mono focus:border-[#BC2121] focus:outline-none"
                        />
                        {item.bgColor && (
                          <button
                            type="button"
                            onClick={() => updateItem(idx, { bgColor: "" })}
                            className="h-9 px-2 text-sm text-gray-400 hover:text-gray-700 border border-gray-200 rounded-lg"
                            title="Reset to section background color"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setItems((prev) => [...prev, emptyItem()])}
          className="mt-4 w-full py-2.5 border-2 border-dashed border-gray-300 hover:border-[#ED1C24] text-gray-600 hover:text-[#ED1C24] rounded-xl text-sm font-medium transition flex items-center justify-center gap-2"
        >
          <Icon icon="mdi:plus" />
          Add Another Card
        </button>

        <p className="text-[11px] text-gray-400 text-center mt-2">
          {PNG_IMAGE_ACCEPT_HINT}
        </p>
      </div>
    </form>
  );
}
