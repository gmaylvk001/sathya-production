/**
 * Shared shape definitions, color presets, badge styles, and PNG validation
 * for the combined Category Cards & Super Matrix component.
 */

export const OUTER_CARD_SHAPES = [
  {
    id: "rounded-card",
    label: "Soft Rounded Card",
    className: "rounded-3xl",
  },
  {
    id: "soft-card",
    label: "Medium Rounded Card",
    className: "rounded-2xl",
  },
  {
    id: "classic-card",
    label: "Classic Card",
    className: "rounded-xl",
  },
  {
    id: "sharp-card",
    label: "Sharp Card",
    className: "rounded-none",
  },
  {
    id: "no-card",
    label: "No Outer Card",
    className: "rounded-2xl",
    noCard: true,
  },
];

export function getOuterCardShapeConfig(cardShapeId) {
  return OUTER_CARD_SHAPES.find((s) => s.id === cardShapeId) || OUTER_CARD_SHAPES[0];
}

export const CARD_SHAPES = [
  {
    id: "rounded-rect",
    label: "Rounded Box (4:3)",
    containerClass: "rounded-2xl aspect-[4/3]",
    clipPath: undefined,
  },
  {
    id: "circle",
    label: "Circle",
    containerClass: "rounded-full aspect-square",
    clipPath: undefined,
  },
  {
    id: "rounded-square",
    label: "Rounded Square",
    containerClass: "rounded-[24px] aspect-square",
    clipPath: undefined,
  },
  {
    id: "squircle",
    label: "Squircle",
    containerClass: "rounded-[34px] aspect-square",
    clipPath: undefined,
  },
  {
    id: "square",
    label: "Square",
    containerClass: "rounded-md aspect-square",
    clipPath: undefined,
  },
  {
    id: "pill",
    label: "Pill / Oval",
    containerClass: "rounded-full aspect-[4/3]",
    clipPath: undefined,
  },
  {
    id: "leaf",
    label: "Leaf / Petal",
    containerClass: "rounded-tl-[36px] rounded-br-[36px] rounded-tr-xl rounded-bl-xl aspect-square",
    clipPath: undefined,
  },
  {
    id: "hexagon",
    label: "Hexagon",
    containerClass: "aspect-square",
    clipPath: "polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)",
  },
];

export const BG_COLOR_PRESETS = [
  { label: "White", value: "#ffffff" },
  { label: "Soft Gray", value: "#f3f4f6" },
  { label: "Warm Cream", value: "#fbf8f3" },
  { label: "Soft Red", value: "#fef2f2" },
  { label: "Sky Blue", value: "#eff6ff" },
  { label: "Mint Green", value: "#ecfdf5" },
  { label: "Soft Amber", value: "#fffbeb" },
  { label: "Lavender", value: "#f5f3ff" },
  { label: "Charcoal", value: "#18181b" },
];

export const BADGE_COLOR_OPTIONS = [
  { value: "red", label: "Red Pill", bg: "bg-[#b91c1c]", text: "text-white" },
  { value: "black", label: "Dark / Gold", bg: "bg-[#18181b]", text: "text-[#facc15]" },
  { value: "gray", label: "Slate Gray", bg: "bg-[#3f3f46]", text: "text-white" },
  { value: "olive", label: "Olive / Mustard", bg: "bg-[#78711e]", text: "text-white" },
  { value: "yellow", label: "Bright Yellow", bg: "bg-[#facc15]", text: "text-black" },
  { value: "pink", label: "Soft Coral / Pink", bg: "bg-[#fee2e2]", text: "text-[#dc2626]" },
  { value: "blue", label: "Royal Blue", bg: "bg-[#1d4ed8]", text: "text-white" },
  { value: "emerald", label: "Emerald Green", bg: "bg-[#047857]", text: "text-white" },
];

export function getCardShapeConfig(shapeId) {
  return CARD_SHAPES.find((s) => s.id === shapeId) || CARD_SHAPES[1];
}

export function getBadgeClasses(colorKey = "red") {
  const match = BADGE_COLOR_OPTIONS.find((b) => b.value === colorKey);
  return match ? `${match.bg} ${match.text}` : "bg-[#b91c1c] text-white";
}

export const PNG_IMAGE_ACCEPT =
  "image/png,image/webp,image/avif,.png,.webp,.avif";
export const PNG_IMAGE_ACCEPT_HINT =
  "Upload only PNG, WebP, or AVIF format image (.png, .webp, .avif)";

const ALLOWED_CATEGORY_CARD_EXTS = new Set(["png", "webp", "avif"]);
const ALLOWED_CATEGORY_CARD_MIMES = new Set([
  "image/png",
  "image/webp",
  "image/avif",
]);

export function consumePngImage(file, inputEl) {
  if (!file) return { file: null, error: "" };
  const name = String(file?.name || "").toLowerCase();
  const ext = name.includes(".") ? name.split(".").pop().trim() : "";
  const mime = String(file?.type || "").toLowerCase().trim();
  const valid =
    ALLOWED_CATEGORY_CARD_EXTS.has(ext) &&
    (!mime ||
      mime === "application/octet-stream" ||
      ALLOWED_CATEGORY_CARD_MIMES.has(mime));

  if (!valid) {
    const error = "Upload only PNG, WebP, or AVIF format image";
    if (inputEl) {
      try {
        inputEl.value = "";
      } catch (e) {}
    }
    if (typeof window !== "undefined") {
      import("react-toastify")
        .then(({ toast }) => toast.error(error))
        .catch(() => {});
    }
    return { file: null, error };
  }

  return { file, error: "" };
}
