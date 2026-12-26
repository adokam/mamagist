import { afterEach, describe, expect, it, vi } from "vitest";

import {
  IMAGE_DECODE_ERROR,
  imageMaxDimension,
  prepareCommunityImage,
  preparedImageFilename,
  scaledImageSize,
} from "./imagePrepare";

describe("image size helpers", () => {
  it("caps each kind at its longest side", () => {
    expect(imageMaxDimension("avatar")).toBe(1024);
    expect(imageMaxDimension("cover")).toBe(1600);
    expect(imageMaxDimension("circle")).toBe(1600);
    expect(imageMaxDimension("post")).toBe(2048);
    expect(imageMaxDimension("story")).toBe(2048);
  });

  it("keeps the aspect ratio and never upscales", () => {
    expect(scaledImageSize(4000, 2000, 2048)).toEqual({ width: 2048, height: 1024 });
    expect(scaledImageSize(800, 600, 1024)).toEqual({ width: 800, height: 600 });
    expect(scaledImageSize(1000, 3000, 1600)).toEqual({ width: 533, height: 1600 });
  });

  it("makes a safe JPEG name", () => {
    expect(preparedImageFilename("My Baby Photo.HEIC")).toBe("my-baby-photo.jpg");
    expect(preparedImageFilename("...png")).toBe("picture.jpg");
  });
});

describe("prepareCommunityImage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("rejects SVG pictures in plain words", async () => {
    const file = new File(["<svg/>"], "bad.svg", { type: "image/svg+xml" });
    await expect(prepareCommunityImage(file, "post")).rejects.toThrow(/not allowed/);
  });

  it("gives the plain error when a picture cannot decode and never returns the original", async () => {
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => {
        throw new Error("decode failed");
      }),
    );
    const file = new File(["heic bytes"], "photo.heic", { type: "image/heic" });
    await expect(prepareCommunityImage(file, "post")).rejects.toThrow(IMAGE_DECODE_ERROR);
  });

  it("re-encodes to a smaller JPEG with a new name", async () => {
    const close = vi.fn();
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => ({ width: 4000, height: 2000, close })),
    );
    const drawImage = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage,
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (
      this: HTMLCanvasElement,
      callback: BlobCallback,
      type?: string,
    ) {
      expect(this.width).toBe(1024);
      expect(this.height).toBe(512);
      expect(type).toBe("image/jpeg");
      callback(new Blob(["jpeg"], { type: "image/jpeg" }));
    });

    const file = new File(["png bytes"], "My Photo.png", { type: "image/png" });
    const prepared = await prepareCommunityImage(file, "avatar");
    expect(prepared.name).toBe("my-photo.jpg");
    expect(prepared.type).toBe("image/jpeg");
    expect(drawImage).toHaveBeenCalled();
    expect(close).toHaveBeenCalled();
  });
});
