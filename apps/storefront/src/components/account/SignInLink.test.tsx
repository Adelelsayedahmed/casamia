import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderIn, testRouter } from "@/test/intl";
import { SignInLink } from "./SignInLink";

// T111, FR-033, contracts/routes.md: the link's page sends its email and key from the browser,
// once, and goes where the answer says; a link that can't be used offers a new one.
const fetchMock = vi.fn<typeof fetch>();
const replace = vi.fn();
const reply = (status: number, body: unknown) => Promise.resolve(Response.json(body, { status }));
beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  replace.mockReset();
});

const open = (props: { email?: string; linkKey?: string; next?: string; save?: string } = {}) =>
  renderIn(
    "en",
    <StrictMode>
      <SignInLink email="mona@example.com" linkKey="k3y" {...props} />
    </StrictMode>,
    "/en/account/sign-in/link",
    { ...testRouter(), replace },
  );

describe("SignInLink", () => {
  it("signs in once, even drawn twice, and goes where the answer says", async () => {
    fetchMock.mockImplementation(() => reply(200, { address: "/en/checkout" }));
    open({ next: "/en/checkout", save: "prod_sofa" });
    expect(screen.getByRole("status").textContent).toBe("Signing you in…");
    await act(() => Promise.resolve());
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/account/sign-in?locale=en");
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string)).toEqual({
      email: "mona@example.com",
      key: "k3y",
      next: "/en/checkout",
      save: "prod_sofa",
    });
    expect(replace).toHaveBeenCalledWith("/en/checkout");
  });

  it.each([["link"], ["invalid"]])("offers a new link when the answer is %s", async (error) => {
    fetchMock.mockImplementation(() => reply(400, { error }));
    open();
    expect(await screen.findByRole("heading", { name: "This link can't be used" })).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe("mona@example.com");
  });

  it("offers a new link at once for a link without its key", () => {
    open({ linkKey: "" });
    expect(screen.getByRole("heading", { name: "This link can't be used" })).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("offers to try again when the shop can't answer, and tries once more", async () => {
    fetchMock.mockImplementationOnce(() => Promise.reject(new TypeError("offline")));
    open();
    expect((await screen.findByRole("alert")).textContent).toBe(
      "We couldn't sign you in. Please try again.",
    );
    fetchMock.mockImplementationOnce(() => reply(200, { address: "/en/account" }));
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(replace).toHaveBeenCalledWith("/en/account");
  });
});
