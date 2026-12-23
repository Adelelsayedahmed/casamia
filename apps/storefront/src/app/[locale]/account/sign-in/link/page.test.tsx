import { act, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useAccountBackend } from "@/test/account-pages";
import { renderIn, testRouter } from "@/test/intl";
import SignInLinkPage, { generateMetadata } from "./page";

// T111, T121, FR-033, contracts/routes.md /account/sign-in/link: signs in from the browser, then
// goes to `next` on this site only; `save` saves the piece; a bad link offers a new one.
const backend = useAccountBackend();
const props = (locale: string, search: Record<string, string> = {}) => ({
  params: Promise.resolve({ locale }),
  searchParams: Promise.resolve(search),
});

describe("the sign-in link's page", () => {
  it("is private: never indexed", async () => {
    expect(await generateMetadata(props("ar"))).toMatchObject({
      title: "تسجيل الدخول",
      robots: { index: false },
    });
  });

  it("sends the link's email and key with `next` on this site and the piece to save", async () => {
    backend.answer("/api/account/sign-in", 200, { address: "/en/products/nile-sofa" });
    const replace = vi.fn();
    renderIn(
      "en",
      await SignInLinkPage(
        props("en", {
          email: "mona@example.com",
          key: "k3y",
          next: "/en/products/nile-sofa",
          save: "prod_nile-sofa",
        }),
      ),
      "/en/account/sign-in/link",
      { ...testRouter(), replace },
    );
    await act(() => Promise.resolve());
    const [url, init] = backend.fetchMock.mock.calls.at(-1) as [string, RequestInit];
    expect(url).toBe("/api/account/sign-in?locale=en");
    expect(JSON.parse(init.body as string)).toEqual({
      email: "mona@example.com",
      key: "k3y",
      next: "/en/products/nile-sofa",
      save: "prod_nile-sofa",
    });
    expect(replace).toHaveBeenCalledWith("/en/products/nile-sofa");
  });

  it("offers a new link, the email empty, for a link without its email", async () => {
    renderIn("en", await SignInLinkPage(props("en", { key: "k3y" })));
    expect(screen.getByRole("heading", { name: "This link can't be used" })).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe("");
    expect(backend.fetchMock).not.toHaveBeenCalled();
  });

  it("drops a `next` elsewhere, and offers a new link for one without its key", async () => {
    renderIn(
      "en",
      await SignInLinkPage(props("en", { email: "mona@example.com", next: "//evil.example" })),
    );
    expect(screen.getByRole("heading", { name: "This link can't be used" })).toBeTruthy();
    expect(backend.fetchMock).not.toHaveBeenCalled();
  });
});
