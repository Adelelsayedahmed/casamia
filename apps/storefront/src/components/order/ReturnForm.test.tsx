import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Locale } from "@/i18n/locales";
import type { ReturnQuote } from "@/lib/checkout/schema";
import { messages, renderIn, testRouter } from "@/test/intl";
import { deliveredOrder } from "@/test/order";
import { ReturnForm } from "./ReturnForm";

// T104 (feature 005, FR-034 to FR-036): the pieces, how many and why, how they come back, and what the
// customer gets back before they send it. The amounts are the shop's (contracts/money.md examples).
const PATH = "/api/orders/order_01/k3y/returns";
const BACK = "/orders/order_01/k3y";
const { lines, returns } = deliveredOrder();
const offer = returns.offer as NonNullable<typeof returns.offer>;

type Sent = { items: { lineId: string; quantity: number; reason: string }[]; backBy: string };
const reply = (status: number, body: unknown) => Promise.resolve(Response.json(body, { status }));
/** The shop's quotes, by contracts/money.md; and its answer to a request. */
const quoteOf = ({ items, backBy }: Sent): ReturnQuote => {
  const pieces = items.reduce(
    (sum, { lineId, quantity }) => sum + quantity * (lineId === "ordli_sofa" ? 68_000 : 1_200),
    0,
  );
  const wrong = items.some(({ reason }) => reason !== "changed_mind");
  const tripFee = backBy === "collected" && !wrong ? 1_500 : 0;
  return { pieces, tripFee, delivery: 0, offered: Math.max(pieces - tripFee, 0) };
};
const quotes = vi.fn((sent: Sent) => reply(200, quoteOf(sent)));
const requests = vi.fn<(sent: unknown) => Promise<Response>>();
const push = vi.fn();
const refresh = vi.fn();

beforeEach(() => {
  for (const mock of [quotes, requests, push, refresh]) mock.mockReset();
  quotes.mockImplementation((sent) => reply(200, quoteOf(sent)));
  requests.mockImplementation(() => reply(201, {}));
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>((input, init) => {
      const [path, query] = (input as string).split("?");
      expect(query).toMatch(/^locale=(en|ar)$/);
      const body: unknown = JSON.parse(init?.body as string);
      return path === `${PATH}/quote` ? quotes(body as Sent) : requests(body);
    }),
  );
});

const show = ({
  locale = "en",
  owes = false,
  given = offer,
  order = lines,
}: { locale?: Locale; owes?: boolean; given?: typeof offer; order?: typeof lines } = {}) =>
  renderIn(
    locale,
    <ReturnForm offer={given} lines={order} owes={owes} path={PATH} back={BACK} />,
    `/${locale}`,
    { ...testRouter(push), refresh },
  );
const user = userEvent.setup();
const tick = (name: RegExp) => user.click(screen.getByRole("checkbox", { name }));
const why = (at = 0) => screen.getAllByRole<HTMLSelectElement>("combobox", { name: "Why" })[at];
const choose = async (reason: string, at = 0) => {
  await user.selectOptions(why(at) as HTMLSelectElement, reason);
};
const send = () => user.click(screen.getByRole("button", { name: "Send request" }));
/** What stands beside the form: each amount, then the words under them. */
const amounts = () =>
  [...document.querySelectorAll("aside dl div")]
    .filter((row) => row.children.length === 2 && row.children[0]?.tagName === "DT")
    .map((row) => [...row.children].map((cell) => cell.textContent));
const said = () => document.querySelector("aside [aria-live]")?.textContent;
const alert = () => screen.queryByRole("alert")?.textContent;

describe("Ask to return", () => {
  it("shows each piece that can go back, and why one made for them only when it is wrong", async () => {
    show();
    const [cushion, sofa] = within(screen.getByRole("group", { name: "Which pieces?" }))
      .getAllByRole("listitem")
      .map((item) => item.textContent);
    expect(cushion).toBe("Siwa cushion");
    expect(sofa).toBe("Nile sofa220 cm · LinenMade for you: only if something is wrong with it.");
    expect(said()).toBe("Choose the pieces and a reason to see it.");
    await tick(/Nile sofa/);
    expect([...(why() as HTMLSelectElement).options].map((option) => option.text)).toEqual([
      "Choose a reason",
      "It is faulty or damaged",
      "It is not what I ordered",
    ]);
    // One of it: no number to pick.
    expect(screen.queryByRole("combobox", { name: "How many" })).toBeNull();
    expect(quotes).not.toHaveBeenCalled();
  });

  it("shows what comes back with every change, less the trip (examples 21 and 22)", async () => {
    show();
    await tick(/Siwa cushion/);
    const many = screen.getByRole<HTMLSelectElement>("combobox", { name: "How many" });
    expect([...many.options].map((option) => option.text)).toEqual(["1", "2", "3", "4"]);
    await user.selectOptions(many, "2");
    expect(said()).toBe("Choose the pieces and a reason to see it.");
    await choose("I changed my mind");
    expect(screen.getByText("The piece must be unused.")).toBeTruthy();
    expect(screen.getByText("The trip costs EGP 1,500.")).toBeTruthy();
    await waitFor(() => {
      expect(amounts()).toEqual([
        ["The pieces", "EGP 2,400"],
        ["The trip to collect them", "− EGP 1,500"],
        ["You get back", "EGP 900"],
      ]);
    });
    expect(said()).toContain(
      "We send it within 7 days of the pieces being back with us: the way you paid if you paid online, otherwise by bank transfer.",
    );
    await user.click(screen.getByRole("radio", { name: /I bring them to the showroom/ }));
    await waitFor(() => {
      expect(amounts()).toEqual([
        ["The pieces", "EGP 2,400"],
        ["You get back", "EGP 2,400"],
      ]);
    });
    expect(quotes.mock.calls.map(([body]) => body)).toEqual([
      {
        items: [{ lineId: "ordli_cushion", quantity: 2, reason: "changed_mind" }],
        backBy: "collected",
      },
      {
        items: [{ lineId: "ordli_cushion", quantity: 2, reason: "changed_mind" }],
        backBy: "showroom",
      },
    ]);
  });

  it("takes nothing off for the trip when something is wrong, and gives the delivery back", async () => {
    quotes.mockImplementation(() =>
      reply(200, { pieces: 4_800, tripFee: 0, delivery: 1_500, offered: 6_300 }),
    );
    show();
    await tick(/Siwa cushion/);
    await choose("It is faulty or damaged");
    expect(screen.getByText("The trip is on us, as something is wrong with a piece.")).toBeTruthy();
    await waitFor(() => {
      expect(amounts()).toEqual([
        ["The pieces", "EGP 4,800"],
        ["The delivery you paid", "EGP 1,500"],
        ["You get back", "EGP 6,300"],
      ]);
    });
  });

  it("says when the trip leaves nothing (example 24), and what is owed comes off first", async () => {
    show({ owes: true });
    await tick(/Siwa cushion/);
    await choose("I changed my mind");
    await waitFor(() => {
      expect(said()).toContain("Bring them to our showroom and nothing is taken off.");
    });
    expect(said()).not.toContain("still have to pay");
    await user.click(screen.getByRole("radio", { name: /showroom/ }));
    await waitFor(() => {
      expect(said()).toContain("What you still have to pay comes off it first.");
    });
  });

  it("says nothing of a trip for pieces that cost nothing", async () => {
    quotes.mockImplementation(() => reply(200, { pieces: 0, tripFee: 0, delivery: 0, offered: 0 }));
    show({ given: { ...offer, tripFee: 0 } });
    // The trip and the showroom.
    expect(screen.getAllByText("Free.")).toHaveLength(2);
    await tick(/Siwa cushion/);
    await choose("I changed my mind");
    await waitFor(() => {
      expect(amounts()).toEqual([
        ["The pieces", "EGP 0"],
        ["You get back", "EGP 0"],
      ]);
    });
    expect(said()).not.toContain("trip");
  });

  it("sends the pieces, why, the words and the amount shown, and opens the order's returns", async () => {
    show();
    await tick(/Siwa cushion/);
    await choose("It is not what I ordered");
    await tick(/Nile sofa/);
    await choose("It is faulty or damaged", 1);
    // Pasted from Word, with the character it uses for a line break, which the backend refuses.
    await user.click(screen.getByRole("textbox"));
    await user.paste("A leg is\u000b loose");
    await waitFor(() => {
      expect(amounts().at(-1)).toEqual(["You get back", "EGP 69,200"]);
    });
    await send();
    expect(requests).toHaveBeenCalledExactlyOnceWith({
      items: [
        { lineId: "ordli_cushion", quantity: 1, reason: "wrong_piece" },
        { lineId: "ordli_sofa", quantity: 1, reason: "faulty" },
      ],
      backBy: "collected",
      explanation: "A leg is loose",
      expectedRefund: 69_200,
    });
    expect(push).toHaveBeenCalledExactlyOnceWith("/en/orders/order_01/k3y#returns");
  });

  it("asks for a piece, then for the reason, and says so until they are there", async () => {
    show();
    await send();
    expect(screen.getByText("Choose at least one piece.")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("checkbox", { name: /Siwa cushion/ }));
    await tick(/Siwa cushion/);
    expect(screen.queryByText("Choose at least one piece.")).toBeNull();
    await tick(/Nile sofa/);
    await choose("I changed my mind");
    await send();
    expect(document.activeElement).toBe(why(1));
    expect(why(1)?.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getAllByText("Choose a reason.")).toHaveLength(1);
    // Taken off again, nothing is missing.
    await tick(/Nile sofa/);
    expect(screen.queryByText("Choose a reason.")).toBeNull();
    expect(requests).not.toHaveBeenCalled();
  });

  it("shows only the answer to the pieces on screen, however late an older one comes", async () => {
    const late = Promise.withResolvers<Response>();
    quotes.mockImplementationOnce(() => late.promise);
    show();
    await tick(/Siwa cushion/);
    await choose("I changed my mind");
    expect(said()).toBe("Working it out…");
    await user.click(screen.getByRole("radio", { name: /showroom/ }));
    await waitFor(() => {
      expect(amounts().at(-1)).toEqual(["You get back", "EGP 1,200"]);
    });
    late.resolve(Response.json({ pieces: 1_200, tripFee: 1_500, delivery: 0, offered: 0 }));
    await late.promise;
    expect(amounts().at(-1)).toEqual(["You get back", "EGP 1,200"]);
  });

  it("never sends before the amount shows, and works it out again when asked", async () => {
    quotes.mockImplementationOnce(() => reply(503, { error: "try_again" }));
    show();
    await tick(/Siwa cushion/);
    await choose("It is faulty or damaged");
    await screen.findByText(/It can't be worked out right now/);
    await send();
    expect(alert()).toBe("Please wait until you see what you get back, then send your request.");
    expect(requests).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => {
      expect(amounts().at(-1)).toEqual(["You get back", "EGP 1,200"]);
    });
  });

  it("shows the new amount when it changed, and sends that one next", async () => {
    const quote = { pieces: 2_400, tripFee: 1_600, delivery: 0, offered: 800 };
    requests.mockImplementationOnce(() => reply(409, { error: "refund_changed", quote }));
    show();
    await tick(/Siwa cushion/);
    await user.selectOptions(screen.getByRole("combobox", { name: "How many" }), "2");
    await choose("I changed my mind");
    await waitFor(() => {
      expect(amounts().at(-1)).toEqual(["You get back", "EGP 900"]);
    });
    await send();
    expect(alert()).toBe(
      "What you get back has changed. Please check it, then send your request again.",
    );
    expect(amounts().at(-1)).toEqual(["You get back", "EGP 800"]);
    expect(push).not.toHaveBeenCalled();
    await send();
    expect(requests).toHaveBeenLastCalledWith(expect.objectContaining({ expectedRefund: 800 }));
    expect(push).toHaveBeenCalledOnce();
  });

  it("reads the page again when they can't go back any more, and keeps to what is left", async () => {
    requests.mockImplementationOnce(() => reply(409, { error: "not_returnable" }));
    const { rerender } = show();
    await tick(/Siwa cushion/);
    await user.selectOptions(screen.getByRole("combobox", { name: "How many" }), "4");
    await choose("I changed my mind");
    await waitFor(() => {
      expect(amounts().at(-1)).toEqual(["You get back", "EGP 3,300"]);
    });
    await send();
    expect(alert()).toBe(
      "Some of these pieces can't be returned any more. The page now shows what can be.",
    );
    expect(refresh).toHaveBeenCalledOnce();
    expect(push).not.toHaveBeenCalled();
    // Another two were asked for elsewhere, and the 14 days are over.
    const left = [
      { lineId: "ordli_cushion", quantityLeft: 2, reasons: ["faulty" as const] },
      ...offer.lines.slice(1),
    ];
    rerender(
      <ReturnForm
        offer={{ ...offer, lines: left }}
        lines={lines}
        owes={false}
        path={PATH}
        back={BACK}
      />,
    );
    expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "How many" }).value).toBe("2");
    expect(why()?.value).toBe("");
    expect(
      screen.getByText("More than 14 days since the delivery: only if something is wrong with it."),
    ).toBeTruthy();
  });

  it("says to try again when the shop can't be reached, and sends once however often pressed", async () => {
    const slow = Promise.withResolvers<Response>();
    requests.mockImplementationOnce(() => slow.promise);
    show();
    await tick(/Siwa cushion/);
    await choose("It is faulty or damaged");
    await waitFor(() => {
      expect(amounts().at(-1)).toEqual(["You get back", "EGP 1,200"]);
    });
    await send();
    expect(screen.getByRole("button", { name: "Send request" }).getAttribute("aria-disabled")).toBe(
      "true",
    );
    await send();
    expect(requests).toHaveBeenCalledOnce();
    slow.resolve(Response.json({ error: "try_again" }, { status: 503 }));
    await waitFor(() => {
      expect(alert()).toBe("Your request couldn't be sent. Please try again in a moment.");
    });
    // A change to the form takes the message away.
    await user.click(screen.getByRole("radio", { name: /showroom/ }));
    expect(alert()).toBeUndefined();
  });

  it("names a custom size, and has the way back to the order", () => {
    const [, sofa] = lines;
    show({
      order: [
        lines[0] as (typeof lines)[number],
        {
          ...(sofa as (typeof lines)[number]),
          customSize: { lengthCm: 242, widthCm: 100, heightCm: 85 },
          options: [],
        },
      ],
    });
    expect(
      screen.getByRole("checkbox", { name: "Nile sofa Custom size 242 × 100 × 85 cm" }),
    ).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to your order" }).getAttribute("href")).toBe(
      "/en/orders/order_01/k3y",
    );
  });

  it("is in Arabic on an Arabic page", async () => {
    const t = messages.ar.order;
    show({ locale: "ar" });
    expect(screen.getByRole("group", { name: t.return.pieces })).toBeTruthy();
    await tick(/Siwa cushion/);
    await user.selectOptions(
      screen.getByRole("combobox", { name: t.return.reason }),
      t.returns.reasons.changed_mind,
    );
    expect(screen.getByText("تكلفة الاستلام 1,500 ج.م.")).toBeTruthy();
    await waitFor(() => {
      expect(amounts()).toEqual([
        ["القطع", "1,200 ج.م"],
        ["تكلفة استلامها من عندك", "− 1,500 ج.م"],
        ["المبلغ الذي تسترده", "0 ج.م"],
      ]);
    });
    await user.click(screen.getByRole("button", { name: t.return.send }));
    await waitFor(() => {
      expect(push).toHaveBeenCalledWith("/ar/orders/order_01/k3y#returns");
    });
  });
});
