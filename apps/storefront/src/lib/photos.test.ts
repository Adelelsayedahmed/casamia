import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config.ts";
import { OPENING_QUALITY, photoImages } from "./photos.ts";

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

  // T209: the photos' addresses are saved with the photos and sent to visitors, so they must be
  // public; a name that only works inside the server's own network is refused.
  it("stops the build on an address only the server's own network knows", () => {
    for (const url of [
      "http://medusa-server:9000/static",
      "http://s3:9000/media",
      "https://minio",
    ]) {
      expect(() => photoImages(url)).toThrow(
        `PHOTO_URL must be the photos' public address, not one inside the server (got "${url}")`,
      );
    }
  });

  it("accepts a public IPv6 address, which has no dot either", () => {
    expect(photoImages("http://[2001:db8::1]/media")).toEqual({
      remotePatterns: [new URL("http://[2001:db8::1]/media/**")],
      dangerouslyAllowLocalIP: false,
    });
  });
});

// Feature 006 T064: next/image refuses a quality that isn't on its list, and the photo then doesn't show.
it("lets a page's opening photo be saved lighter than the others", () => {
  expect(OPENING_QUALITY).toBeLessThan(75);
  expect(nextConfig.images?.qualities).toEqual([OPENING_QUALITY, 75]);
});
