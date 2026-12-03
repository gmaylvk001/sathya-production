"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useRegion } from "@/context/RegionContext";
import { isKarnatakaPincode } from "@/lib/regionHelper";

function isCollectionListingPath(pathname) {
  const p = String(pathname || "");
  return p === "/collection" || p.startsWith("/collection/");
}

/** Shared flag fetch so many cards only hit the API once. */
let flagPromise = null;
let flagCached = null;
let flagCachedAt = 0;
const FLAG_TTL_MS = 5000;

async function fetchAvailabilityFlag() {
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
        flagCached = Boolean(data?.enabled);
        flagCachedAt = Date.now();
        return flagCached;
      })
      .catch(() => {
        flagCached = false;
        flagCachedAt = Date.now();
        return false;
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
let flushPromise = null;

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
        flushPromise = flushCodeBatch().finally(() => {
          flushPromise = null;
        });
      }, 40);
    }
  });
}

/**
 * Collection + Karnataka + UniletProductAvailablityShow=On
 * → check OwnerProduct.product_item_code for the card item_code.
 *
 * @returns {{ active: boolean, available: boolean|null, loading: boolean }}
 * available null while loading; true/false when known.
 */
export default function useUniletCollectionAvailability(itemCode) {
  const pathname = usePathname();
  const { pincode, region } = useRegion();
  const isCollection = isCollectionListingPath(pathname);
  const isKarnataka =
    isKarnatakaPincode(pincode) ||
    String(region || "").trim().toLowerCase() === "karnataka";

  const [active, setActive] = useState(false);
  const [available, setAvailable] = useState(null);
  const [loading, setLoading] = useState(false);

  const code = String(
    itemCode || ""
  ).trim();

  useEffect(() => {
    let cancelled = false;

    async function run() {
      if (!isCollection || !isKarnataka) {
        if (!cancelled) {
          setActive(false);
          setAvailable(null);
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      const enabled = await fetchAvailabilityFlag();
      if (cancelled) return;

      if (!enabled) {
        setActive(false);
        setAvailable(null);
        setLoading(false);
        return;
      }

      setActive(true);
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
  }, [isCollection, isKarnataka, code, pincode, region, pathname]);

  return { active, available, loading };
}
