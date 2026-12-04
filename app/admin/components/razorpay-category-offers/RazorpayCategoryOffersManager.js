"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "@iconify/react";

function formatTs(ts) {
  if (!ts) return "—";
  const n = Number(ts);
  if (!Number.isFinite(n) || n <= 0) return "—";
  const ms = n < 1e12 ? n * 1000 : n;
  return new Date(ms).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function sameCategorySet(a = [], b = []) {
  const aa = [...a].map(String).sort();
  const bb = [...b].map(String).sort();
  if (aa.length !== bb.length) return false;
  return aa.every((v, i) => v === bb[i]);
}

function getOfferCategories(offer) {
  if (Array.isArray(offer?.categories) && offer.categories.length) {
    return offer.categories.map(String);
  }
  if (offer?.category) return [String(offer.category)];
  return [];
}

function CategoryMultiSelect({
  options = [],
  value = [],
  onChange,
  disabled = false,
}) {
  const [open, setOpen] = useState(true);
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((c) => c.toLowerCase().includes(q));
  }, [options, query]);

  const toggle = (cat) => {
    if (disabled) return;
    if (value.includes(cat)) {
      onChange(value.filter((c) => c !== cat));
    } else {
      onChange([...value, cat]);
    }
  };

  const remove = (cat) => {
    if (disabled) return;
    onChange(value.filter((c) => c !== cat));
  };

  return (
    <div className="relative min-w-[260px]">
      <div
        className={`rounded-xl border bg-white transition ${
          open ? "border-indigo-400 ring-2 ring-indigo-100" : "border-gray-200"
        }`}
      >
        <div className="flex flex-wrap items-center gap-1.5 p-2 min-h-[42px]">
          {value.length === 0 && (
            <span className="text-xs text-gray-400 px-1 py-0.5">
              Select categories…
            </span>
          )}
          {value.map((cat) => (
            <span
              key={cat}
              className="inline-flex items-center gap-1 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-100 px-2 py-0.5 text-[11px] font-semibold"
            >
              {cat}
              <button
                type="button"
                aria-label={`Remove ${cat}`}
                onClick={() => remove(cat)}
                className="text-indigo-500 hover:text-indigo-800"
              >
                <Icon icon="mdi:close" className="text-sm" />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="ml-auto text-gray-400 hover:text-gray-700 p-1"
            aria-label="Toggle category list"
          >
            <Icon
              icon={open ? "mdi:chevron-up" : "mdi:chevron-down"}
              className="text-lg"
            />
          </button>
        </div>

        {open && (
          <div className="border-t border-gray-100 p-2">
            <div className="relative mb-2">
              <Icon
                icon="mdi:magnify"
                className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 text-base"
              />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search categories"
                className="w-full rounded-lg border border-gray-200 pl-8 pr-2 py-1.5 text-xs outline-none focus:border-indigo-400"
                autoFocus
              />
            </div>
            <div className="max-h-44 overflow-y-auto space-y-0.5 pr-1">
              {filtered.length === 0 && (
                <p className="text-xs text-gray-400 px-2 py-3">No categories found</p>
              )}
              {filtered.map((cat) => {
                const selected = value.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggle(cat)}
                    className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                      selected
                        ? "bg-indigo-50 text-indigo-900"
                        : "hover:bg-gray-50 text-gray-700"
                    }`}
                  >
                    <span className="font-medium">{cat}</span>
                    <span
                      className={`w-4 h-4 rounded border flex items-center justify-center ${
                        selected
                          ? "bg-indigo-600 border-indigo-600 text-white"
                          : "border-gray-300 bg-white"
                      }`}
                    >
                      {selected && <Icon icon="mdi:check" className="text-[11px]" />}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-100">
              <button
                type="button"
                className="text-[11px] text-gray-500 hover:text-gray-800"
                onClick={() => onChange([])}
              >
                Clear all
              </button>
              <button
                type="button"
                className="text-[11px] font-semibold text-indigo-700 hover:text-indigo-900"
                onClick={() => setOpen(false)}
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function RazorpayCategoryOffersManager() {
  const [rows, setRows] = useState([]);
  const [categories, setCategories] = useState([]);
  const [drafts, setDrafts] = useState({}); // offerId -> string[]
  const [editingId, setEditingId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");
  const [message, setMessage] = useState("");
  // Default "all" so expired/inactive offers still appear for mapping cleanup
  const [statusFilter, setStatusFilter] = useState("");

  useEffect(() => {
    if (!message) return undefined;
    const t = setTimeout(() => setMessage(""), 3500);
    return () => clearTimeout(t);
  }, [message]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setWarning("");
    try {
      const [offerRes, catRes] = await Promise.all([
        fetch(`/api/razorpay-category-offers?status=${encodeURIComponent(statusFilter)}`),
        fetch("/api/categories"),
      ]);
      const offerJson = await offerRes.json();
      if (!offerRes.ok || !offerJson.success) {
        throw new Error(offerJson.error || "Failed to fetch Razorpay offers");
      }
      setRows(offerJson.data || []);
      if (offerJson.warning) setWarning(offerJson.warning);
      if (Array.isArray(offerJson.pruned) && offerJson.pruned.length) {
        setMessage(
          `Removed ${offerJson.pruned.length} stale mapping(s) — offer expired/deleted in Razorpay (min/max & dates live only on Razorpay, not in Mongo).`
        );
      }
      const nextDrafts = {};
      for (const o of offerJson.data || []) {
        nextDrafts[o.id] = getOfferCategories(o);
      }
      setDrafts(nextDrafts);

      const cats = await catRes.json();
      if (Array.isArray(cats)) {
        const names = cats
          .filter((c) => String(c.parentid || "none") === "none" || !c.parentid)
          .map((c) => c.category_name || c.name || "")
          .filter(Boolean);
        const all = cats.map((c) => c.category_name || c.name || "").filter(Boolean);
        setCategories(Array.from(new Set([...names, ...all])).sort((a, b) => a.localeCompare(b)));
      }
    } catch (e) {
      setError(e.message || "Load failed");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const startEdit = (offer) => {
    setEditingId(offer.id);
    setDrafts((prev) => ({
      ...prev,
      [offer.id]: getOfferCategories(offer),
    }));
    setMessage("");
  };

  const cancelEdit = (offer) => {
    setDrafts((prev) => ({
      ...prev,
      [offer.id]: getOfferCategories(offer),
    }));
    setEditingId(null);
  };

  const saveCategories = async (offer) => {
    const selected = Array.isArray(drafts[offer.id]) ? drafts[offer.id] : [];
    setBusyId(offer.id);
    setMessage("");
    try {
      const res = await fetch("/api/razorpay-category-offers", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          razorpay_offer_id: offer.id,
          categories: selected,
          razorpay_title: offer.name || "",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Save failed");
      }
      setMessage(
        selected.length
          ? `Updated categories for “${offer.name || "Offer"}”: ${selected.join(", ")}`
          : `Cleared categories for “${offer.name || "Offer"}”`
      );
      setEditingId(null);
      await load();
    } catch (e) {
      alert(e.message || "Save failed");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">
            Razorpay Offers → Categories
          </h1>
          <p className="text-sm text-gray-500 mt-1 max-w-2xl">
            Offers are loaded from Razorpay. Use Edit to assign one or more website
            categories. Offer technical IDs stay hidden.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            className="border rounded-lg px-3 py-2 text-sm bg-white"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All offers</option>
            <option value="active">Active offers</option>
          </select>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 border rounded-lg px-3 py-2 text-sm font-medium hover:bg-gray-50"
          >
            <Icon icon="mdi:refresh" />
            Refresh
          </button>
        </div>
      </div>

      {message && (
        <div className="text-sm rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-900 px-3 py-2">
          {message}
        </div>
      )}
      {warning && (
        <div className="text-sm rounded-lg border border-amber-200 bg-amber-50 text-amber-900 px-3 py-2">
          Razorpay API warning: {warning}. Showing saved mappings if any.
        </div>
      )}
      {error && (
        <div className="text-sm rounded-lg border border-red-200 bg-red-50 text-red-800 px-3 py-2">
          {error}
        </div>
      )}

      <div className="overflow-x-auto border rounded-xl bg-white shadow-sm">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
            <tr>
              <th className="p-3">Offer</th>
              <th className="p-3">Status</th>
              <th className="p-3">Period / Amount</th>
              <th className="p-3 min-w-[300px]">Website Categories</th>
              <th className="p-3 w-44">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={5} className="p-6 text-gray-500">
                  Loading offers from Razorpay…
                </td>
              </tr>
            )}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={5} className="p-6 text-gray-500">
                  No offers returned from Razorpay. Create an offer in the Razorpay
                  Dashboard first, or check API keys in .env.
                </td>
              </tr>
            )}
            {!loading &&
              rows.map((offer) => {
                const isEditing = editingId === offer.id;
                const selected = drafts[offer.id] || [];
                const saved = getOfferCategories(offer);
                const dirty = !sameCategorySet(selected, saved);
                const missing = offer.source === "mapping_only" ||
                  String(offer.status).toLowerCase() === "missing_in_razorpay";
                const statusLower = String(offer.status || "").toLowerCase();
                const active =
                  statusLower === "enabled" || statusLower === "active";

                return (
                  <tr
                    key={offer.id}
                    className={`border-t align-top ${
                      isEditing
                        ? "bg-indigo-50/40"
                        : missing
                        ? "bg-amber-50/50"
                        : "hover:bg-gray-50/60"
                    }`}
                  >
                    <td className="p-3">
                      <div className="font-semibold text-gray-900">
                        {offer.name || "Untitled offer"}
                      </div>
                      <div className="text-[11px] text-gray-400 mt-0.5">
                        {missing
                          ? "Saved mapping only — not returned by Razorpay (expired/deleted/wrong key)"
                          : "From Razorpay Dashboard"}
                      </div>
                    </td>
                    <td className="p-3">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                          missing
                            ? "bg-amber-100 text-amber-800"
                            : active
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {missing ? "Missing in Razorpay" : offer.status || "—"}
                      </span>
                    </td>
                    <td className="p-3 text-xs text-gray-600 whitespace-nowrap">
                      <div>{formatTs(offer.starts_at)}</div>
                      <div className="text-gray-400">to {formatTs(offer.ends_at)}</div>
                      {(offer.min_amount != null || offer.max_amount != null) && (
                        <div className="text-indigo-700 font-medium mt-1">
                          {offer.min_amount != null ? `₹${Number(offer.min_amount).toLocaleString("en-IN")}` : "₹0"}
                          {" – "}
                          {offer.max_amount != null
                            ? `₹${Number(offer.max_amount).toLocaleString("en-IN")}`
                            : "∞"}
                        </div>
                      )}
                    </td>
                    <td className="p-3">
                      {isEditing ? (
                        <CategoryMultiSelect
                          options={categories}
                          value={selected}
                          onChange={(next) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [offer.id]: next,
                            }))
                          }
                          disabled={busyId === offer.id}
                        />
                      ) : saved.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {saved.map((cat) => (
                            <span
                              key={cat}
                              className="inline-flex items-center rounded-full bg-gray-100 text-gray-800 border border-gray-200 px-2.5 py-1 text-[11px] font-semibold"
                            >
                              {cat}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400 italic">
                          No categories mapped
                        </span>
                      )}
                    </td>
                    <td className="p-3">
                      {isEditing ? (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busyId === offer.id || !dirty}
                            onClick={() => saveCategories(offer)}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40"
                          >
                            <Icon icon="mdi:content-save-outline" />
                            {busyId === offer.id ? "Saving…" : "Save"}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === offer.id}
                            onClick={() => cancelEdit(offer)}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold border border-gray-300 text-gray-700 hover:bg-white"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startEdit(offer)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-indigo-200 text-indigo-700 bg-indigo-50 hover:bg-indigo-100"
                        >
                          <Icon icon="mdi:pencil-outline" className="text-sm" />
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
