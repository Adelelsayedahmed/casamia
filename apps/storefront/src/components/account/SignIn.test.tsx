import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderIn } from "@/test/intl";
import { SignIn } from "./SignIn";

// T110, FR-033; docs/homepage-design.md "Accounts and the wishlist", question 1 A: one quiet
// column; the email asks for a link, then "Check your email" with "send it again" and "use another
// email"; a used link offers a new one with the email filled in.
const fetchMock = vi.fn<typeof fetch>();
const reply = (status: number, body: unknown) => Promise.resolve(Response.json(body, { status }));
beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

const sent = (n = 0) => JSON.parse(fetchMock.mock.calls[n]?.[1]?.body as string) as unknown;
const email = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Email" });
const send = () => userEvent.click(screen.getByRole("button", { name: "Email me a link" }));

describe("SignIn", () => {
  it("asks for a link, then says to check the email, with focus on that title", async () => {
    fetchMock.mockImplementation(() => reply(202, {}));
    renderIn("en", <SignIn next="/en/checkout" />);
    expect(screen.getByRole("heading", { level: 1, name: "Sign in" })).toBeTruthy();
    expect(
      screen.getByText("New to Casamia? Your account is made the first time you sign in."),
    ).toBeTruthy();
    await userEvent.type(email(), " mona@example.com ");
    await send();
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/account/sign-in-link?locale=en");
    expect(sent()).toEqual({ email: "mona@example.com", next: "/en/checkout" });
    const title = screen.getByRole("heading", { level: 1, name: "Check your email" });
    expect(document.activeElement).toBe(title);
    expect(
      screen.getByText(
        "We've sent a link to \u2066mona@example.com\u2069. It works once, within 30 minutes.",
      ),
    ).toBeTruthy();
  });

  it("sends it again, and takes another email", async () => {
    fetchMock.mockImplementation(() => reply(202, {}));
    renderIn(
      "en",
      <SignIn save="prod_sofa" note="Sign in to save the Nile sofa to your wishlist." />,
    );
    expect(screen.getByText("Sign in to save the Nile sofa to your wishlist.")).toBeTruthy();
    await userEvent.type(email(), "mona@example.com");
    await send();
    await userEvent.click(screen.getByRole("button", { name: "send it again" }));
    expect(sent(1)).toEqual({ email: "mona@example.com", save: "prod_sofa" });
    await userEvent.click(screen.getByRole("button", { name: "use another email" }));
    expect(email().value).toBe("");
    expect(document.activeElement).toBe(email());
  });

  it("explains a wrong email under the field, and sends nothing", async () => {
    renderIn("en", <SignIn />);
    await userEvent.type(email(), "mona@");
    await send();
    expect(
      screen.getByText("Please enter a valid email address, like name@example.com."),
    ).toBeTruthy();
    expect(email().getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(email());
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("explains an email the shop refuses", async () => {
    fetchMock.mockImplementation(() => reply(400, { error: "email" }));
    renderIn("en", <SignIn />);
    await userEvent.type(email(), "mona@example.com");
    await send();
    expect(email().getAttribute("aria-invalid")).toBe("true");
  });

  it.each([
    [
      429,
      "too_many",
      "Too many links were asked for just now. Please wait a little and try again.",
    ],
    [503, "try_again", "We couldn't send the link. Please try again."],
  ])("says why when the shop answers %s", async (status, error, message) => {
    fetchMock.mockImplementation(() => reply(status, { error }));
    renderIn("en", <SignIn />);
    await userEvent.type(email(), "mona@example.com");
    await send();
    expect(screen.getByRole("alert").textContent).toBe(message);
  });

  it("shows sending while it asks", async () => {
    const pending = Promise.withResolvers<Response>();
    fetchMock.mockImplementation(() => pending.promise);
    renderIn("en", <SignIn />);
    await userEvent.type(email(), "mona@example.com");
    await send();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Sending…" }).disabled).toBe(true);
    pending.resolve(Response.json({}, { status: 202 }));
    expect(await screen.findByRole("heading", { name: "Check your email" })).toBeTruthy();
  });

  it("offers a new link for a used one, the email filled in, in Arabic", async () => {
    fetchMock.mockImplementation(() => reply(202, {}));
    renderIn("ar", <SignIn expired="mona@example.com" note="لا يظهر" />);
    expect(screen.getByRole("heading", { name: "لا يمكن استخدام هذا الرابط" })).toBeTruthy();
    expect(screen.queryByText("لا يظهر")).toBeNull();
    expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe("mona@example.com");
    await userEvent.click(screen.getByRole("button", { name: "أرسل لي رابطًا جديدًا" }));
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/account/sign-in-link?locale=ar");
    expect(screen.getByRole("heading", { name: "تفقّد بريدك الإلكتروني" })).toBeTruthy();
  });
});
