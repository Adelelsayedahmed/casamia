import { readFileSync } from "node:fs";
import { describe, expect, it } from "@jest/globals";
import { readPhoto } from "../photo-file";

// T085, research R8, contracts/admin-api.md "Homepage content": an uploaded photo's real type and
// size, read from the file itself; its name and what the browser calls it are never believed.
const bytes = (...parts: (string | number[])[]) =>
  Buffer.concat(
    parts.map((part) =>
      typeof part === "string" ? Buffer.from(part, "latin1") : Buffer.from(part),
    ),
  );
const be16 = (n: number) => [n >> 8, n & 255];
const be32 = (n: number) => [0, 0, ...be16(n)];
const le16 = (n: number) => [n & 255, n >> 8];
const le24 = (n: number) => [n & 255, (n >> 8) & 255, 0];
const JPEG = [0xff, 0xd8];
/** A JPEG's frame: its marker, length, precision, height and width. */
const frame = (marker: number, width: number, height: number) => [
  ...[0xff, marker, 0, 17, 8],
  ...be16(height),
  ...be16(width),
  ...Array<number>(10).fill(0),
];
const segment = (marker: number, length: number) => [
  ...[0xff, marker],
  ...be16(length + 2),
  ...Array<number>(length).fill(0xff),
];
const png = (width: number, height: number) =>
  bytes([0x89], "PNG\r\n", [0x1a, 0x0a], be32(13), "IHDR", be32(width), be32(height));
const webp = (kind: string, ...rest: number[][]) =>
  bytes("RIFF", [0, 0, 0, 0], "WEBP", kind, [0, 0, 0, 0], ...rest);

describe("readPhoto", () => {
  it("reads a real photo of the shop", () => {
    const photo = readFileSync("../storefront/public/img/v4-hero1.jpg");
    const read = readPhoto(photo);
    expect(read).toMatchObject({ type: "image/jpeg", extension: "jpg" });
    expect(read?.width).toBeGreaterThanOrEqual(1600);
    expect(read?.height).toBeGreaterThanOrEqual(1000);
  });

  it.each([
    ["its first frame", bytes(JPEG, frame(0xc0, 2000, 1300))],
    ["a progressive one", bytes(JPEG, frame(0xc2, 2000, 1300))],
    [
      "one after the camera's notes and the colour tables",
      bytes(JPEG, segment(0xe1, 40), segment(0xc4, 12), [0xff], frame(0xc0, 2000, 1300)),
    ],
  ])("reads a JPEG's size: %s", (_, file) => {
    expect(readPhoto(file)).toEqual({
      type: "image/jpeg",
      extension: "jpg",
      width: 2000,
      height: 1300,
    });
  });

  it("reads a PNG's size", () => {
    expect(readPhoto(png(1800, 1100))).toEqual({
      type: "image/png",
      extension: "png",
      width: 1800,
      height: 1100,
    });
  });

  it.each([
    [
      "lossy",
      webp("VP8 ", [0, 0, 0], [0x9d, 0x01, 0x2a], le16(1800), le16(1100), [0, 0, 0, 0, 0, 0]),
    ],
    // Width and height less one, 14 bits each.
    [
      "lossless",
      webp(
        "VP8L",
        [0x2f],
        [1799 & 255, (1799 >> 8) | ((1099 & 3) << 6)],
        [(1099 >> 2) & 255, 1099 >> 10, ...[0, 0, 0, 0, 0]],
      ),
    ],
    ["extended", webp("VP8X", [0, 0, 0, 0], le24(1799), le24(1099), [0, 0])],
  ])("reads a WebP's size: %s", (_, file) => {
    expect(readPhoto(file)).toEqual({
      type: "image/webp",
      extension: "webp",
      width: 1800,
      height: 1100,
    });
  });

  it.each([
    ["nothing", Buffer.alloc(0)],
    ["a page", bytes("<!doctype html><script>alert(1)</script>")],
    ["a drawing that can hold a program", bytes('<svg xmlns="http://www.w3.org/2000/svg"/>')],
    ["a GIF", bytes("GIF89a", [1, 0, 1, 0])],
    ["a JPEG cut off before its size", bytes(JPEG, segment(0xe1, 40))],
    [
      "a JPEG whose picture starts without a size",
      bytes(JPEG, [0xff, 0xda, 0, 8], segment(0xe1, 9)),
    ],
    ["a JPEG that stops making sense", bytes(JPEG, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0])],
    ["a JPEG with a part of no length", bytes(JPEG, [0xff, 0xe1, 0, 0], frame(0xc0, 9, 9))],
    ["a PNG cut off", png(1800, 1100).subarray(0, 20)],
    ["a WebP cut off", webp("VP8X", [0, 0, 0, 0])],
    ["a WebP of another kind", webp("ANIM", Array<number>(20).fill(1))],
    [
      "a sound in the same wrapping",
      bytes("RIFF", [0, 0, 0, 0], "WAVE", Array<number>(30).fill(1)),
    ],
  ])("refuses %s", (_, file) => {
    expect(readPhoto(file)).toBeNull();
  });
});
