import { getLocale, getTranslations } from "next-intl/server";
import { afterEach, describe, expect, it } from "vitest";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import { setLocaleSegment } from "../test/next-root-params.ts";
import { requestConfig } from "./request.ts";

// next-intl asks this for each request: the page's language and its messages (FR-017).
const segment = (value: string) => () => Promise.resolve(value);

describe("request config", () => {
  afterEach(() => {
    setLocaleSegment("en");
  });

  it.each([
    ["en", en],
    ["ar", ar],
  ] as const)("serves the [locale] segment %s with its own messages", async (locale, messages) => {
    await expect(requestConfig(undefined, segment(locale))).resolves.toEqual({ locale, messages });
  });

  it("prefers the language a server function asks for over the segment", async () => {
    await expect(requestConfig("ar", segment("en"))).resolves.toEqual({
      locale: "ar",
      messages: ar,
    });
  });

  it.each(["fr", "EN", "favicon.ico"])(
    "falls back to English for the segment %j",
    async (value) => {
      await expect(requestConfig(undefined, segment(value))).resolves.toEqual({
        locale: "en",
        messages: en,
      });
    },
  );

  it("is what next-intl uses: the segment from next/root-params, or the language asked for", async () => {
    setLocaleSegment("ar");
    expect(await getLocale()).toBe("ar");
    expect((await getTranslations("footer"))("more")).toBe(ar.footer.more);
    expect((await getTranslations({ locale: "en", namespace: "footer" }))("more")).toBe("More");
  });
});
