import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { useAccountBackend } from "@/test/account-pages";
import { renderIn } from "@/test/intl";
import SignInPage, { generateMetadata } from "./page";

// T111, FR-033, contracts/routes.md /account/sign-in: `?next=` a path on this site only, `?save=`
// a piece named in the note and saved once in, `?out=1` says the shopper is signed out.
const backend = useAccountBackend();
const props = (locale: string, search: Record<string, string | string[]> = {}) => ({
  params: Promise.resolve({ locale }),
  searchParams: Promise.resolve(search),
});
const draw = async (locale: "en" | "ar", search: Record<string, string | string[]> = {}) =>
  renderIn(locale, await SignInPage(props(locale, search)), `/${locale}/account/sign-in`);

describe("the sign-in page", () => {
  it("is private: never indexed", async () => {
    expect(await generateMetadata(props("en"))).toMatchObject({
      title: "Sign in",
      robots: { index: false },
    });
  });

  it("asks for a link that leads back to `next`", async () => {
    backend.answer("/api/account/sign-in-link", 202, {});
    await draw("en", { next: "/en/checkout" });
    expect(screen.getByRole("heading", { level: 1, name: "Sign in" })).toBeTruthy();
    expect(screen.queryByText("You're signed out.")).toBeNull();
    await userEvent.type(screen.getByRole("textbox", { name: "Email" }), "mona@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Email me a link" }));
    const [url, init] = backend.fetchMock.mock.calls.at(-1) as [string, RequestInit];
    expect(url).toBe("/api/account/sign-in-link?locale=en");
    expect(JSON.parse(init.body as string)).toEqual({
      email: "mona@example.com",
      next: "/en/checkout",
    });
  });

  it("drops a `next` elsewhere", async () => {
    backend.answer("/api/account/sign-in-link", 202, {});
    await draw("en", { next: "https://evil.example", save: ["a", "b"] });
    await userEvent.type(screen.getByRole("textbox", { name: "Email" }), "mona@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Email me a link" }));
    const [, init] = backend.fetchMock.mock.calls.at(-1) as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({ email: "mona@example.com" });
  });

  it("names the piece to save, in the page's language", async () => {
    await draw("ar", { save: "prod_nile-sofa", next: "/ar/products/nile-sofa" });
    expect(
      screen.getByText("سجّل الدخول لحفظ كنبة النيل في المفضلة. سيُحفظ بمجرد تسجيل دخولك."),
    ).toBeTruthy();
  });

  it("speaks of a piece it can't name without its name", async () => {
    await draw("en", { save: "prod_gone" });
    expect(
      screen.getByText(
        "Sign in to save this piece to your wishlist. It's saved as soon as you're in.",
      ),
    ).toBeTruthy();
  });

  it("says the shopper is signed out", async () => {
    await draw("en", { out: "1" });
    expect(screen.getByText("You're signed out.")).toBeTruthy();
  });
});
