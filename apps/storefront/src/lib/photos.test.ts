import { describe, expect, it } from "vitest";
import { photoImages } from "./photos.ts";

// contracts/environment.md, PHOTO_URL: next/image loads the owner's photos only from there.
describe("photoImages", () => {
  it("allows photos from the R2 bucket's public address, and nothing local", () => {
    expect(photoImages("https://files.casamia.example/")).toEqual({
      remotePatterns: [new URL("https://files.casamia.example/**")],
      dangerouslyAllowLocalIP: false,
    });
  });

  it("allows the backend's local storage in development", () => {
    for (const url of ["http://localhost:9000/static", "http://127.0.0.1:9000/static"]) {
      const images = photoImages(url);
      expect(images.remotePatterns).toEqual([new URL(`${url}/**`)]);
      expect(images.dangerouslyAllowLocalIP).toBe(true);
    }
  });

  it("allows no outside photos without PHOTO_URL", () => {
    for (const url of [undefined, "", "  "]) {
      expect(photoImages(url)).toEqual({ remotePatterns: [], dangerouslyAllowLocalIP: false });
    }
  });

  it("stops the build on an address that is not one", () => {
    expect(() => photoImages("files.casamia.example")).toThrow();
  });
});
