import {
  isWebPOrAvifBuffer,
  originalUploadBasename,
  originalUploadExtension,
  readUploadBuffer,
  writeOriginalUpload,
} from "@/lib/saveOriginalUpload";

const ALLOWED_EXTS = new Set(["png", "webp", "avif"]);
const ALLOWED_MIMES = new Set(["image/png", "image/webp", "image/avif"]);

function isPngBuffer(buffer) {
  if (!buffer || buffer.length < 8) return false;
  return (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  );
}

export async function saveCircleImageCarouselImage(file) {
  const ext = originalUploadExtension(file);
  const mime = String(file?.type || "").toLowerCase().trim();
  const hasAllowedExt = ALLOWED_EXTS.has(ext);
  const hasAllowedMime =
    !mime || mime === "application/octet-stream" || ALLOWED_MIMES.has(mime);

  if (!hasAllowedExt || !hasAllowedMime) {
    throw new Error("Upload only PNG, WebP, or AVIF format image");
  }

  const buffer = await readUploadBuffer(file);
  if (!isPngBuffer(buffer) && !isWebPOrAvifBuffer(buffer)) {
    throw new Error("Upload only PNG, WebP, or AVIF format image");
  }

  const filename = `${Date.now()}-${originalUploadBasename(file)}.${ext}`;
  const publicPath = writeOriginalUpload(buffer, "circle-image-carousel", filename);
  return {
    path: publicPath,
    width: undefined,
    height: undefined,
  };
}
