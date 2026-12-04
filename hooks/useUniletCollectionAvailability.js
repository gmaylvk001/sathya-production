"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useRegion } from "@/context/RegionContext";
import { isKarnatakaPincode } from "@/lib/regionHelper";
import {
  getUniletAvailabilityPathPolicy,
  resolveUniletAvailabilityFlags,
} from "@/lib/uniletAvailabilityScope";

/** Shared flag fetch so many cards only hit the API once. */
let flagPromise = null;
let flagCached = null;
let flagCachedAt = 0;
const FLAG_TTL_MS = 5000;

async function fetchAvailabilityFlags() {
  const now = Date.now();
  if (flagCached !== null && now - flagCachedAt < FLAG_TTL_MS) {
    return flagCached;
  }
  if (!flagPromise) {
    flagPromise = fetch("/api/unilet-product-availability/flag", {
      cache: "no-store",
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        flagCached = {
          enabled: Boolean(data?.enabled),
          hideUnavailable: Boolean(data?.hideUnavailable),
        };
        flagCachedAt = Date.now();
        return flagCached;
      })
      .catch(() => {
        flagCached = { enabled: false, hideUnavailable: false };
        flagCachedAt = Date.now();
        return flagCached;
      })
      .finally(() => {
        flagPromise = null;
      });
  }
  return flagPromise;
}

/** Batch item_code existence checks across cards. */
const pendingCodes = new Set();
const codeResults = new Map();
const codeWaiters = new Map();
let flushTimer = null;

function notifyCode(code, value) {
  codeResults.set(code, value);
  const waiters = codeWaiters.get(code);
  if (waiters) {
    waiters.forEach((resolve) => resolve(value));
    codeWaiters.delete(code);
  }
}

async function flushCodeBatch() {
  const codes = [...pendingCodes];
  pendingCodes.clear();
  flushTimer = null;
  if (!codes.length) return;

  try {
    const res = await fetch("/api/owner-products/check-item-codes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({ codes }),
    });
    const data = await res.json().catch(() => ({}));
    const existsMap = data?.exists || {};
    for (const code of codes) {
      notifyCode(code, Boolean(existsMap[code]));
    }
  } catch {
    for (const code of codes) {
      notifyCode(code, false);
    }
  }
}

function requestCodeExists(code) {
  const key = String(code || "").trim();
  if (!key) return Promise.resolve(false);
  if (codeResults.has(key)) return Promise.resolve(codeResults.get(key));

  return new Promise((resolve) => {
    if (!codeWaiters.has(key)) codeWaiters.set(key, []);
    codeWaiters.get(key).push(resolve);
    pendingCodes.add(key);
    if (!flushTimer) {
      flushTimer = setTimeout(() => {
        flushCodeBatch();
      }, 40);
    }
  });
}

/**
 * Karnataka availability on listing cards:
 * - /collection/*:
 *   - UniletProductAvailablityShow=On → show Delivery Available / Not Available UI
 *   - UniletProductCardHideAvailablityShow=On → hide Not Available cards
 * - /search/*:
 *   - UniletProductAvailablityShow=On → show Delivery Available / Not Available UI
 *   - UniletProductCardHideAvailablityShow is ignored (unavailable cards stay visible)
 *
 * @returns {{ active: boolean, hideUnavailable: boolean, available: boolean|null, loading: boolean }}
 */
export default function useUniletCollectionAvailability(itemCode) {
  const pathname = usePathname();
  const { pincode, region } = useRegion();
  const isSupportedPath = getUniletAvailabilityPathPolicy(pathname).supported;
  const isKarnataka =
    isKarnatakaPincode(pincode) ||
    String(region || "").trim().toLowerCase() === "karnataka";

  const [active, setActive] = useState(false);
  const [hideUnavailable, setHideUnavailable] = useState(false);
  const [available, setAvailable] = useState(null);
  const [loading, setLoading] = useState(false);

  const code = String(itemCode || "").trim();

  useEffect(() => {
    let cancelled = false;

    async function run() {
      if (!isSupportedPath || !isKarnataka) {
        if (!cancelled) {
          setActive(false);
          setHideUnavailable(false);
          setAvailable(null);
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      const flags = await fetchAvailabilityFlags();
      if (cancelled) return;

      const { showOn, hideOn } = resolveUniletAvailabilityFlags(pathname, flags);

      if (!showOn && !hideOn) {
        setActive(false);
        setHideUnavailable(false);
        setAvailable(null);
        setLoading(false);
        return;
      }

      setActive(showOn);
      setHideUnavailable(hideOn);

      if (!code) {
        setAvailable(false);
        setLoading(false);
        return;
      }

      const exists = await requestCodeExists(code);
      if (cancelled) return;
      setAvailable(exists);
      setLoading(false);
    }

    run();
    return () => {
      cancelled = true;
    };
  }, [isSupportedPath, isKarnataka, code, pincode, region, pathname]);

  return { active, hideUnavailable, available, loading };
}
