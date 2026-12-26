// What an uploaded photo really is (feature 005, research R8): its type and its size in pixels,
// read from the first bytes of the file itself. The three kinds the site can show; an SVG, which
// can hold a program, is not one of them.
export interface PhotoFile {
  type: "image/jpeg" | "image/png" | "image/webp";
  extension: "jpg" | "png" | "webp";
  width: number;
  height: number;
}

type Size = Pick<PhotoFile, "width" | "height">;

/** A JPEG says its size in its frame, after any number of other parts (camera notes, tables). */
function jpegSize(file: Buffer): Size {
  let at = 2;
  while (file.readUInt8(at) === 0xff) {
    const marker = file.readUInt8(at + 1);
    // Any number of 0xFF may stand before a part.
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    // C0 to CF are frames, but for the tables C4, C8 and CC among them.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: file.readUInt16BE(at + 5), width: file.readUInt16BE(at + 7) };
    }
    const length = file.readUInt16BE(at + 2);
    // The picture itself starts (DA), or a part says it has no length: no size to come.
    if (marker === 0xda || length < 2) break;
    at += 2 + length;
  }
  throw new Error("No size");
}

function webpSize(file: Buffer): Size {
  switch (file.toString("latin1", 12, 16)) {
    case "VP8 ":
      return { width: file.readUInt16LE(26) & 0x3fff, height: file.readUInt16LE(28) & 0x3fff };
    case "VP8L": {
      const both = file.readUInt32LE(21);
      return { width: (both & 0x3fff) + 1, height: ((both >> 14) & 0x3fff) + 1 };
    }
    case "VP8X":
      return { width: file.readUIntLE(24, 3) + 1, height: file.readUIntLE(27, 3) + 1 };
    default:
      throw new Error("No size");
  }
}

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** The photo in this file, or null when it is not one the site can show. */
export function readPhoto(file: Buffer): PhotoFile | null {
  try {
    if (file.subarray(0, 2).equals(Buffer.from([0xff, 0xd8]))) {
      return { type: "image/jpeg", extension: "jpg", ...jpegSize(file) };
    }
    if (file.subarray(0, 8).equals(PNG)) {
      const size = { width: file.readUInt32BE(16), height: file.readUInt32BE(20) };
      return { type: "image/png", extension: "png", ...size };
    }
    const wrapping = file.toString("latin1", 0, 4) + file.toString("latin1", 8, 12);
    if (wrapping === "RIFFWEBP") {
      return { type: "image/webp", extension: "webp", ...webpSize(file) };
    }
    return null;
  } catch {
    // The file ends before its size, or holds none.
    return null;
  }
}
