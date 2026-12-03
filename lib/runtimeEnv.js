import fs from "fs";
import path from "path";

/**
 * Read a key from the project .env file on disk (not process.env snapshot).
 * Lets On/Off toggles take effect without restarting the Next server.
 */
export function readDotEnvValue(name) {
  const target = String(name || "").trim().toLowerCase();
  if (!target) return undefined;

  try {
    const envPath = path.resolve(process.cwd(), ".env");
    if (!fs.existsSync(envPath)) {
      return readProcessEnvValue(target);
    }

    const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const idx = trimmed.indexOf("=");
      if (idx === -1) continue;
      const key = trimmed.slice(0, idx).trim();
      if (key.toLowerCase() !== target) continue;
      let val = trimmed.slice(idx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      return val;
    }
  } catch {
    // fall through to process.env
  }

  return readProcessEnvValue(target);
}

function readProcessEnvValue(targetLower) {
  const key = Object.keys(process.env).find(
    (k) => k.toLowerCase() === targetLower
  );
  return key ? process.env[key] : undefined;
}

/** on / 1 / true / yes (any case) => true */
export function isRuntimeEnvOn(name) {
  const value = String(readDotEnvValue(name) ?? "")
    .trim()
    .toLowerCase();
  return ["on", "1", "true", "yes"].includes(value);
}

export function isUniletProductAvailabilityShowEnabled() {
  return isRuntimeEnvOn("UniletProductAvailablityShow");
}

/** Hide Karnataka collection cards that are Not Available in OwnerProduct. */
export function isUniletProductCardHideAvailabilityShowEnabled() {
  return isRuntimeEnvOn("UniletProductCardHideAvailablityShow");
}
