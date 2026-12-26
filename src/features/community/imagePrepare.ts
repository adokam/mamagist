export type CommunityImageKind = "avatar" | "cover" | "circle" | "post" | "story";

const MAX_DIMENSIONS: Record<CommunityImageKind, number> = {
  avatar: 1024,
  cover: 1600,
  circle: 1600,
  post: 2048,
  story: 2048,
};

export const IMAGE_DECODE_ERROR =
  "This picture type cannot open here. Choose a JPG or PNG picture.";
export const IMAGE_SVG_ERROR = "This picture type is not allowed. Choose a JPG or PNG picture.";

export function imageMaxDimension(kind: CommunityImageKind): number {
  return MAX_DIMENSIONS[kind];
}

/** Keep the aspect ratio and never upscale a small picture. */
export function scaledImageSize(
  width: number,
  height: number,
  maxDimension: number,
): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (!longest || longest <= maxDimension) return { width, height };
  const scale = maxDimension / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** Safe output name. The picture always leaves here as a JPEG. */
export function preparedImageFilename(name: string): string {
  const base = name
    .replace(/\.[^.]+$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${base || "picture"}.jpg`;
}

function isSvg(file: File): boolean {
  return file.type === "image/svg+xml" || /\.svg$/i.test(file.name);
}

async function decodeImage(file: File): Promise<ImageBitmap> {
  if (typeof createImageBitmap !== "function") throw new Error(IMAGE_DECODE_ERROR);
  try {
    // from-image applies the phone camera rotation before we re-encode.
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    // Some browsers reject the options bag. One plain retry still decodes
    // through the browser. A picture that cannot decode, like HEIC on a
    // browser without support, fails here too and never uploads as is.
    try {
      return await createImageBitmap(file);
    } catch {
      throw new Error(IMAGE_DECODE_ERROR);
    }
  }
}

/**
 * Re-encode a community picture before upload. Drawing it to a canvas and
 * saving a fresh JPEG removes location and camera metadata, fixes phone
 * rotation and caps the size. A GIF becomes a still JPEG from its first
 * frame. The original file is never used as a fallback.
 */
export async function prepareCommunityImage(file: File, kind: CommunityImageKind): Promise<File> {
  if (isSvg(file)) throw new Error(IMAGE_SVG_ERROR);
  if (file.type && !file.type.startsWith("image/")) throw new Error(IMAGE_DECODE_ERROR);

  const bitmap = await decodeImage(file);
  try {
    const size = scaledImageSize(bitmap.width, bitmap.height, imageMaxDimension(kind));
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error(IMAGE_DECODE_ERROR);
    context.drawImage(bitmap, 0, 0, size.width, size.height);
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/jpeg", 0.85);
    });
    if (!blob) throw new Error(IMAGE_DECODE_ERROR);
    return new File([blob], preparedImageFilename(file.name), {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
  } finally {
    bitmap.close();
  }
}
