/**
 * Route-scoping helpers for Unilet product availability on listing cards.
 * - /collection and /collection/*: honor both UniletProductAvailablityShow and
 *   UniletProductCardHideAvailablityShow.
 * - /search and /search/*: honor UniletProductAvailablityShow only (never hide
 *   unavailable cards even when UniletProductCardHideAvailablityShow=On).
 */
export function getUniletAvailabilityPathPolicy(pathname) {
  const p = String(pathname || "").trim();
  const isCollection = p === "/collection" || p.startsWith("/collection/");
  const isSearch = p === "/search" || p.startsWith("/search/");
  return {
    supported: isCollection || isSearch,
    allowShow: isCollection || isSearch,
    allowHideUnavailable: isCollection,
  };
}

export function resolveUniletAvailabilityFlags(pathname, flags = {}) {
  const policy = getUniletAvailabilityPathPolicy(pathname);
  if (!policy.supported) {
    return { showOn: false, hideOn: false };
  }
  return {
    showOn: policy.allowShow && Boolean(flags?.enabled),
    hideOn: policy.allowHideUnavailable && Boolean(flags?.hideUnavailable),
  };
}
