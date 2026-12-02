/**
 * Karnataka WOS (Unilet) terms acceptance — per identity (guest vs logged-in user).
 * Guest accept must NOT skip the modal for a later logged-in account.
 */

import { userIdFromToken, AUTH_TOKEN_KEY, AUTH_SESSION_KEY } from "@/lib/clientAuthSession";

export const KARNATAKA_WOS_ACCEPT_KEY = "sathya_karnataka_wos_accepted_v1";
export const KARNATAKA_WOS_GUEST_ID = "guest";

export const KARNATAKA_WOS_TERMS_TEXT =
  "Your order will be fulfilled and delivered through our Wholly Owned Subsidiary (WOS), ie. Unilet Appliances Private Limited. Please proceed with your order to enjoy a seamless shopping experience";

/** Current acceptance identity: logged-in userId, else "guest". */
export function getKarnatakaWosIdentity() {
  if (typeof window === "undefined") return KARNATAKA_WOS_GUEST_ID;
  try {
    const token =
      localStorage.getItem(AUTH_TOKEN_KEY) ||
      localStorage.getItem("token");
    const fromToken = userIdFromToken(token);
    if (fromToken) return String(fromToken);

    const sessionRaw = localStorage.getItem(AUTH_SESSION_KEY);
    if (sessionRaw) {
      const sess = JSON.parse(sessionRaw);
      if (sess?.userId) return String(sess.userId);
    }

    const userRaw = localStorage.getItem("sathya_user");
    if (userRaw) {
      const user = JSON.parse(userRaw);
      const id = user?.userId || user?._id || user?.id;
      if (id) return String(id);
    }
  } catch {
    /* ignore */
  }
  return KARNATAKA_WOS_GUEST_ID;
}

function readAcceptMap() {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(KARNATAKA_WOS_ACCEPT_KEY);
    if (!raw) return {};
    // Legacy single-flag → treat as guest-only so logged-in users are asked again
    if (raw === "true" || raw === "1") {
      return { [KARNATAKA_WOS_GUEST_ID]: { accepted: true, at: Date.now(), legacy: true } };
    }
    const parsed = JSON.parse(raw);
    if (parsed?.accepted && !parsed?.byIdentity) {
      return {
        [KARNATAKA_WOS_GUEST_ID]: {
          accepted: true,
          at: parsed.at || Date.now(),
          legacy: true,
        },
      };
    }
    if (parsed?.byIdentity && typeof parsed.byIdentity === "object") {
      return parsed.byIdentity;
    }
    return {};
  } catch {
    return {};
  }
}

function writeAcceptMap(map) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      KARNATAKA_WOS_ACCEPT_KEY,
      JSON.stringify({ byIdentity: map, updatedAt: Date.now() })
    );
  } catch {
    /* ignore quota */
  }
}

export function hasAcceptedKarnatakaWos(identity = null) {
  const id = identity || getKarnatakaWosIdentity();
  const map = readAcceptMap();
  return Boolean(map[id]?.accepted);
}

export function markAcceptedKarnatakaWos(identity = null) {
  const id = identity || getKarnatakaWosIdentity();
  const map = readAcceptMap();
  map[id] = { accepted: true, at: Date.now() };
  writeAcceptMap(map);
}

export function clearAcceptedKarnatakaWos(identity = null) {
  if (typeof window === "undefined") return;
  try {
    if (identity == null) {
      localStorage.removeItem(KARNATAKA_WOS_ACCEPT_KEY);
      return;
    }
    const map = readAcceptMap();
    delete map[identity];
    writeAcceptMap(map);
  } catch {
    /* ignore */
  }
}
