import test from "node:test";
import assert from "node:assert/strict";
import {
  getUniletAvailabilityPathPolicy,
  resolveUniletAvailabilityFlags,
} from "../lib/uniletAvailabilityScope.js";

test("/search supports show availability only and never hides unavailable cards", () => {
  const policy = getUniletAvailabilityPathPolicy("/search");
  assert.deepEqual(policy, {
    supported: true,
    allowShow: true,
    allowHideUnavailable: false,
  });

  // Both .env flags On: /search shows availability UI but does NOT hide unavailable cards
  assert.deepEqual(
    resolveUniletAvailabilityFlags("/search", {
      enabled: true,
      hideUnavailable: true,
    }),
    { showOn: true, hideOn: false }
  );

  // Only hide flag On, show flag Off: /search stays completely inactive
  assert.deepEqual(
    resolveUniletAvailabilityFlags("/search", {
      enabled: false,
      hideUnavailable: true,
    }),
    { showOn: false, hideOn: false }
  );

  // Sub-path under /search behaves the same
  assert.deepEqual(
    resolveUniletAvailabilityFlags("/search/results", {
      enabled: true,
      hideUnavailable: true,
    }),
    { showOn: true, hideOn: false }
  );
});

test("/collection preserves both show and hide-unavailable flags", () => {
  const policy = getUniletAvailabilityPathPolicy("/collection/earbuds");
  assert.deepEqual(policy, {
    supported: true,
    allowShow: true,
    allowHideUnavailable: true,
  });

  assert.deepEqual(
    resolveUniletAvailabilityFlags("/collection", {
      enabled: true,
      hideUnavailable: true,
    }),
    { showOn: true, hideOn: true }
  );

  assert.deepEqual(
    resolveUniletAvailabilityFlags("/collection/earbuds", {
      enabled: false,
      hideUnavailable: true,
    }),
    { showOn: false, hideOn: true }
  );
});

test("unsupported routes disable both flags", () => {
  for (const path of ["/", "/product/earbuds", "/category/audio", "/search-something"]) {
    assert.deepEqual(
      resolveUniletAvailabilityFlags(path, {
        enabled: true,
        hideUnavailable: true,
      }),
      { showOn: false, hideOn: false }
    );
  }
});
