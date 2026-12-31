/**
 * @jest-environment jsdom
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Toaster } from "@medusajs/ui";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { countConfirmed, daysFrom, placesLeft } from "../../../lib/consultation-times";
import type { Consultation } from "../../lib/consultations";
import { browserShims, dismissMessages, fakeBackend } from "../../widgets/__tests__/jsdom";
import ConsultationsPage, { config } from "../consultations/page";

// Whole forms are typed here, letter by letter: a computer busy with other work needs longer.
jest.setTimeout(20_000);

// Feature 005 T070, US4, contracts/admin-api.md "Consultations", FR-024 to FR-026: the
// "Consultations" page: the list, waiting first; one opened, changed, confirmed, moved, cancelled and
// marked as done; one added by hand; the week with the places left at each time, and the month. The
// backend's routes are played by a stand-in that keeps the bookings, counts the places as the
// backend does, and refuses a change made on an older version of one.
const PATH = "/admin/consultations";
/** Half past midnight on Sunday 13 December 2026 in Egypt, still Saturday 12 in UTC. */
const NOW = new Date("2026-12-12T22:30:00Z");
const WHATSAPP = "https://wa.me/201000000003?text=Hello";

const nour: Consultation = {
  id: "cons_nour",
  version: "1",
  place: "home",
  plan: "room",
  day: "2026-12-15",
  time: "11:00",
  name: "Nour Hassan",
  mobile: "+201000000001",
  email: "nour@example.com",
  note: "A long wall",
  locale: "en",
  source: "site",
  status: "waiting",
  where: null,
  teamNote: null,
  sentAt: "2026-12-12T12:05:00.000Z",
  late: false,
  whatsapp: null,
};
const mona: Consultation = {
  ...nour,
  id: "cons_mona",
  name: "منى عادل",
  mobile: "+201000000002",
  email: null,
  note: null,
  locale: "ar",
  day: "2026-12-14",
  time: "15:00",
  place: "showroom",
  plan: "piece",
  late: true,
};
const omar: Consultation = {
  ...nour,
  id: "cons_omar",
  name: "Omar Said",
  mobile: "+201000000003",
  status: "confirmed",
  source: "team",
  place: "video",
  plan: "home",
  day: "2026-12-14",
  time: "15:00",
  note: null,
  where: "https://meet.example/abc",
  teamNote: "Call him after 5",
  whatsapp: WHATSAPP,
};
const hana: Consultation = {
  ...omar,
  id: "cons_hana",
  name: "Hana Aly",
  day: "2026-12-12",
  time: "13:00",
};
const done: Consultation = {
  ...omar,
  id: "cons_done",
  name: "Dina Ali",
  status: "done",
  day: "2026-12-06",
  whatsapp: null,
};
const cancelled: Consultation = {
  ...nour,
  id: "cons_off",
  name: "Karim Nabil",
  status: "cancelled",
  day: "2026-12-16",
};

interface Options {
  atOnce?: number;
}
function backend(start = [mona, nour, hana, omar, done, cancelled], { atOnce = 1 }: Options = {}) {
  let kept = start;
  const left = (from: string, to: string) => {
    const days = daysFrom(from, (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1);
    const confirmed = countConfirmed(kept.filter(({ status }) => status === "confirmed"));
    return placesLeft(days, confirmed, atOnce);
  };
  const server = fakeBackend(({ method, path, search, body }) => {
    if (path === PATH && method === "GET") {
      const query = new URLSearchParams(search);
      const [from, to] = [query.get("from"), query.get("to")];
      const statuses = query.getAll("status[]");
      const consultations = kept.filter(
        ({ day, status }) =>
          (from === null || day >= from) &&
          (to === null || day <= to) &&
          (statuses.length === 0 || statuses.includes(status)),
      );
      return {
        status: 200,
        body: { consultations, atOnce, left: from === null || to === null ? [] : left(from, to) },
      };
    }
    if (method !== "POST") return undefined;
    const { version, ...given } = body as Partial<Consultation>;
    if (path === PATH) {
      const added = { ...nour, note: null, ...given, id: "cons_new", source: "team" as const };
      kept = [...kept, added];
      return { status: 201, body: { consultation: added } };
    }
    const [, id, what] = /^\/admin\/consultations\/(\w+)(?:\/(\w+))?$/.exec(path) ?? [];
    const present = kept.find((one) => one.id === id);
    if (present?.version !== version) {
      return { status: 409, body: { code: "changed_meanwhile", message: "No", present } };
    }
    const status = { confirm: "confirmed", cancel: "cancelled", done: "done" }[what ?? ""];
    kept = kept.map((one) =>
      one.id === id
        ? {
            ...one,
            ...given,
            version: `${one.version}1`,
            ...(status === undefined
              ? {}
              : {
                  status: status as Consultation["status"],
                  late: false,
                  whatsapp: status === "confirmed" ? WHATSAPP : null,
                }),
          }
        : one,
    );
    return { status: 200, body: { consultation: kept.find((one) => one.id === id) } };
  });
  /** Someone else changes one, on a computer of their own. */
  const elsewhere = (id: string, changes: Partial<Consultation>) => {
    kept = kept.map((one) =>
      one.id === id ? { ...one, version: `${one.version}2`, ...changes } : one,
    );
  };
  return { ...server, elsewhere, has: (id: string) => kept.find((one) => one.id === id) };
}

type Server = ReturnType<typeof backend>;
type User = ReturnType<typeof userEvent.setup>;

function show(server: Server = backend()) {
  globalThis.fetch = server.fetch;
  render(
    <>
      <Toaster />
      <ConsultationsPage />
    </>,
  );
  return { user: userEvent.setup({ pointerEventsCheck: 0 }), server };
}
async function open(server?: Server) {
  const page = show(server);
  await screen.findByRole("region", { name: "Waiting for a call" });
  return page;
}
const rows = (title: string) =>
  within(screen.getByRole("region", { name: title }))
    .queryAllByRole("button")
    .map((row) => row.textContent);
/** Opens one from the list. */
async function pick(user: User, name: string) {
  await user.click(screen.getByRole("button", { name: new RegExp(name) }));
  return screen.findByRole("dialog", { name });
}
const press = (user: User, inside: HTMLElement, name: string) =>
  user.click(within(inside).getByRole("button", { name }));
const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
const setDay = (day: string) => {
  fireEvent.change(field("Day"), { target: { value: day } });
};
async function choose(user: User, list: string, option: string) {
  await user.click(screen.getByRole("combobox", { name: list }));
  await user.click(await screen.findByRole("option", { name: option }));
}
/** The times as the list offers them, and those that can't be picked. */
async function times(user: User) {
  await user.click(screen.getByRole("combobox", { name: "Time" }));
  const options = await screen.findAllByRole("option");
  const offered = options.map((option) => option.textContent);
  const off = options
    .filter((option) => option.getAttribute("aria-disabled") === "true")
    .map((option) => option.textContent);
  await user.keyboard("{Escape}");
  return { offered, off };
}
/** What a dialog tells of one, name by name. */
const told = (dialog: HTMLElement) =>
  Object.fromEntries(
    within(dialog)
      .getAllByRole("term")
      .map((term) => [term.textContent, term.nextElementSibling?.textContent]),
  );

describe("the Consultations page", () => {
  beforeAll(() => {
    browserShims({ create: () => "blob:x", revoke: () => undefined });
  });
  beforeEach(() => {
    // Only the date is set: everything that waits still waits for real.
    jest.useFakeTimers({
      now: NOW,
      doNotFake: [
        "cancelAnimationFrame",
        "cancelIdleCallback",
        "clearImmediate",
        "clearInterval",
        "clearTimeout",
        "hrtime",
        "nextTick",
        "performance",
        "queueMicrotask",
        "requestAnimationFrame",
        "requestIdleCallback",
        "setImmediate",
        "setInterval",
        "setTimeout",
      ],
    });
  });
  afterEach(() => {
    dismissMessages();
    jest.useRealTimers();
    window.history.replaceState(null, "", "/app/consultations");
  });

  it("is in the menu as Consultations, before Casamia's other pages, for the Owner and Sales", () => {
    expect(config).toMatchObject({
      label: "Consultations",
      rank: 1,
      permissions: ["casamia_consultations:read"],
    });
  });

  describe("the list", () => {
    it("says it is loading, then shows those waiting, then the confirmed", async () => {
      const { server } = show();
      expect(screen.getByText("Loading the consultations…")).toBeTruthy();
      expect(screen.getByText("Booked on the site, or added by hand.")).toBeTruthy();
      expect(await screen.findByRole("heading", { name: "Waiting for a call · 2" })).toBeTruthy();
      expect(rows("Waiting for a call")).toEqual([
        "Mon 14 Dec, 3 pmمنى عادل+201000000002At the showroom · One pieceWaiting over a day",
        "Tue 15 Dec, 11 amNour Hassan+201000000001In their home · A roomWaiting",
      ]);
      expect(rows("Confirmed")).toEqual([
        "Sat 12 Dec, 1 pmHana Aly+201000000003Video call · A whole homeWas it held?",
        "Mon 14 Dec, 3 pmOmar Said+201000000003Video call · A whole homeConfirmed",
      ]);
      expect(
        screen.getByText(/^A time closes on the site once 1 is confirmed for it\./),
      ).toBeTruthy();
      expect(server.calls).toHaveLength(1);
    });

    it("says how many close a time, and when there are none", async () => {
      await open(backend([], { atOnce: 3 }));
      expect(
        screen.getByText(/^A time closes on the site once 3 are confirmed for it\./),
      ).toBeTruthy();
      expect(screen.getByText("Nobody is waiting.")).toBeTruthy();
      expect(screen.getByText("None is confirmed.")).toBeTruthy();
    });

    it("says so when it can't be loaded", async () => {
      const server = backend();
      server.failing.push(`GET ${PATH}`);
      show(server);
      expect(
        await screen.findByText(
          "The consultations could not be loaded. Reload the page to try again.",
        ),
      ).toBeTruthy();
    });

    it("shows those done and cancelled of the last 30 days when asked", async () => {
      const { user, server } = await open();
      await user.click(screen.getByRole("button", { name: "Show done and cancelled" }));
      await screen.findByRole("region", { name: "Done and cancelled, the last 30 days" });
      expect(rows("Done and cancelled, the last 30 days")).toEqual([
        "Sun 6 Dec, 3 pmDina Ali+201000000003Video call · A whole homeDone",
        "Wed 16 Dec, 11 amKarim Nabil+201000000001In their home · A roomCancelled",
      ]);
      expect(new URLSearchParams(server.calls.at(-1)?.search).get("from")).toBe("2026-11-13");
    });

    it("opens the one that the team's email is about", async () => {
      window.history.replaceState(null, "", "/app/consultations?open=cons_nour");
      const { user } = show();
      const dialog = await screen.findByRole("dialog", { name: "Nour Hassan" });
      await press(user, dialog, "Close");
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it.each([
      ["is done or cancelled", "cons_off"],
      ["is not known", "cons_none"],
    ])("says so when the one of the email %s", async (_, id) => {
      window.history.replaceState(null, "", `/app/consultations?open=${id}`);
      show();
      expect(await screen.findByText("This consultation isn't in the list any more")).toBeTruthy();
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    describe("left open", () => {
      const MINUTE = 60_000;
      let seen: DocumentVisibilityState;
      beforeEach(() => {
        jest.useFakeTimers({ now: NOW, doNotFake: ["queueMicrotask", "nextTick"] });
        seen = "visible";
        Object.defineProperty(document, "visibilityState", { configurable: true, get: () => seen });
      });
      afterEach(() => {
        Reflect.deleteProperty(document, "visibilityState");
      });
      const pass = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
      const look = (how: DocumentVisibilityState) =>
        act(async () => {
          seen = how;
          document.dispatchEvent(new Event("visibilitychange"));
          await jest.advanceTimersByTimeAsync(0);
        });
      const start = async (server: Server) => {
        show(server);
        await pass(0);
      };

      it("shows what came or changed each minute, but asks nothing while nobody looks", async () => {
        const server = backend([nour]);
        await start(server);
        expect(rows("Confirmed")).toEqual([]);
        server.elsewhere("cons_nour", { status: "confirmed", late: false });
        await pass(MINUTE);
        expect(rows("Waiting for a call")).toEqual([]);
        expect(rows("Confirmed")).toHaveLength(1);
        expect(server.calls).toHaveLength(2);

        await look("hidden");
        await pass(5 * MINUTE);
        expect(server.calls).toHaveLength(2);
        server.elsewhere("cons_nour", { status: "cancelled" });
        await look("visible");
        expect(server.calls).toHaveLength(3);
        expect(rows("Confirmed")).toEqual([]);
      });

      it("knows that a day has passed", async () => {
        await start(backend([{ ...omar, day: "2026-12-13" }]));
        expect(rows("Confirmed")[0]).toMatch(/Confirmed$/);
        await pass(24 * 60 * MINUTE);
        expect(rows("Confirmed")[0]).toMatch(/Was it held\?$/);
      });

      it("keeps the list when it can't be had again for a moment", async () => {
        const server = backend([nour]);
        await start(server);
        server.failing.push(`GET ${PATH}`);
        await pass(MINUTE);
        expect(server.calls).toHaveLength(2);
        expect(rows("Waiting for a call")).toHaveLength(1);
      });

      it("asks nothing more once the page is left", async () => {
        const server = backend([nour]);
        await start(server);
        cleanup();
        await pass(MINUTE);
        await look("visible");
        expect(server.calls).toHaveLength(1);
      });
    });
  });

  describe("one consultation", () => {
    it("shows what the visitor asked for", async () => {
      const { user } = await open();
      const dialog = await pick(user, "Nour Hassan");
      expect(told(dialog)).toEqual({
        Mobile: "+201000000001",
        Email: "nour@example.com",
        Language: "English",
        Sent: "12 Dec 2026, 14:05, from the site",
        "Their note": "A long wall",
      });
      expect(within(dialog).getByRole("link", { name: "+201000000001" }).getAttribute("href")).toBe(
        "tel:+201000000001",
      );
      expect(field("Day").value).toBe("2026-12-15");
      expect(screen.getByText("Tuesday 15 December")).toBeTruthy();
      expect(screen.queryByRole("link", { name: /WhatsApp/ })).toBeNull();
      expect(
        screen.getByText("They get an email when it is confirmed, moved or cancelled."),
      ).toBeTruthy();
    });

    it("is confirmed with what was agreed on the phone, then has WhatsApp's message", async () => {
      const { user, server } = await open();
      let dialog = await pick(user, "منى عادل");
      expect(screen.getByText(/^They gave no email, so nothing is emailed/)).toBeTruthy();
      expect(told(dialog).Email).toBe("None given");
      // 3 pm on Monday is Omar's.
      await waitFor(() => {
        expect(screen.getByText("No place is left at this time")).toBeTruthy();
      });
      expect(await times(user)).toEqual({
        offered: [
          "11 am · 1 left",
          "1 pm · 1 left",
          "3 pm · full",
          "5 pm · 1 left",
          "7 pm · 1 left",
        ],
        off: ["3 pm · full"],
      });
      setDay("2026-12-17");
      expect(screen.getByText("Thursday 17 December")).toBeTruthy();
      await screen.findByText("In Egypt");
      await choose(user, "Time", "5 pm · 1 left");
      await choose(user, "Where", "In their home");
      await choose(user, "Planning", "A room");
      await user.type(field("Their address"), "Villa 5");
      await user.type(field("Note for the team"), "Two sofas");
      await press(user, dialog, "Confirm");

      expect(await screen.findByText("Consultation confirmed")).toBeTruthy();
      expect(server.changes()).toMatchObject([
        {
          path: `${PATH}/cons_mona/confirm`,
          body: {
            place: "home",
            plan: "room",
            day: "2026-12-17",
            time: "17:00",
            where: "Villa 5",
            teamNote: "Two sofas",
          },
        },
      ]);
      dialog = screen.getByRole("dialog", { name: "منى عادل" });
      expect(within(dialog).getByText("Thu 17 Dec, 5 pm")).toBeTruthy();
      const link = within(dialog).getByRole("link", { name: "Send the confirmation on WhatsApp" });
      expect(link.getAttribute("href")).toBe(WHATSAPP);
      expect(within(dialog).queryByRole("button", { name: "Confirm" })).toBeNull();
      // The list behind is as it is now, and its own place reads as held.
      expect(await times(user)).toMatchObject({
        off: [],
        offered: expect.arrayContaining(["5 pm · theirs"]),
      });
      await press(user, dialog, "Close");
      expect(rows("Confirmed")).toHaveLength(3);
    });

    it("is changed and stays as it was, waiting", async () => {
      const { user, server } = await open();
      const dialog = await pick(user, "Nour Hassan");
      await user.type(field("Note for the team"), "Call again");
      await press(user, dialog, "Save");
      expect(await screen.findByText("Saved")).toBeTruthy();
      expect(server.changes()).toMatchObject([
        { path: `${PATH}/cons_nour`, body: { teamNote: "Call again", where: "" } },
      ]);
      expect(field("Note for the team").value).toBe("Call again");
      expect(within(dialog).getByRole("button", { name: "Confirm" })).toBeTruthy();
    });

    it("keeps what was typed when it is refused, with the places as they are now", async () => {
      const { user, server } = await open();
      const dialog = await pick(user, "Nour Hassan");
      await user.type(field("Their address"), "Villa 5");
      server.failing.push(`POST ${PATH}/cons_nour/confirm`);
      const before = server.calls.length;
      await press(user, dialog, "Confirm");
      expect(await screen.findByText(server.refusal.message)).toBeTruthy();
      expect(field("Their address").value).toBe("Villa 5");
      await waitFor(() => {
        // The refused one, then the list and the places of its day again.
        expect(server.calls.length).toBe(before + 3);
      });
    });

    describe("changed by someone else while it was open", () => {
      const NOTICE =
        "Someone else changed this consultation while you had it open. This is how it is now, with what you typed still in its place. Check it, then save again.";

      it("shows it as it is now, keeps what was typed, and is saved the next time", async () => {
        const { user, server } = await open();
        const dialog = await pick(user, "Nour Hassan");
        await user.type(field("Note for the team"), "Call again");
        // Picked, then put back: nothing of theirs to keep.
        setDay("2026-12-20");
        setDay("2026-12-15");
        server.elsewhere("cons_nour", {
          day: "2026-12-17",
          time: "17:00",
          where: "Villa 5",
          teamNote: "Prefers evenings",
        });
        await press(user, dialog, "Save");
        const alert = await within(dialog).findByRole("alert");
        expect(alert.textContent).toBe(NOTICE);
        expect(document.activeElement).toBe(alert);
        expect(screen.queryByText("Saved")).toBeNull();
        expect(within(dialog).getByText("Thu 17 Dec, 5 pm")).toBeTruthy();
        expect(field("Day").value).toBe("2026-12-17");
        expect(screen.getByRole("combobox", { name: "Time" }).textContent).toContain("5 pm");
        expect(field("Their address").value).toBe("Villa 5");
        expect(field("Note for the team").value).toBe("Call again");
        // The list behind is as it is now too.
        await waitFor(() => {
          expect(screen.getByText("Thu 17 Dec, 5 pm", { selector: "span" })).toBeTruthy();
        });

        await press(user, dialog, "Save");
        expect(await screen.findByText("Saved")).toBeTruthy();
        expect(within(dialog).queryByRole("alert")).toBeNull();
        expect(server.has("cons_nour")).toMatchObject({
          day: "2026-12-17",
          time: "17:00",
          where: "Villa 5",
          teamNote: "Call again",
        });
        expect(server.changes().map((change) => (change.body as Consultation).version)).toEqual([
          "1",
          "12",
        ]);
      });

      it("stays open with what was typed when they confirmed it, and says so again", async () => {
        const { user, server } = await open();
        const dialog = await pick(user, "Nour Hassan");
        await user.type(field("Their address"), "Villa 5");
        server.elsewhere("cons_nour", { status: "confirmed", whatsapp: WHATSAPP });
        await press(user, dialog, "Confirm");
        await within(dialog).findByRole("alert");
        expect(within(dialog).getByText("Confirmed", { exact: true })).toBeTruthy();
        expect(within(dialog).queryByRole("button", { name: "Confirm" })).toBeNull();
        expect(field("Their address").value).toBe("Villa 5");

        server.elsewhere("cons_nour", { plan: "piece" });
        await press(user, dialog, "Save");
        await waitFor(() => {
          expect(within(dialog).getByRole("alert")).toBe(document.activeElement);
        });
        expect(screen.getByRole("combobox", { name: "Planning" }).textContent).toBe("One piece");
        expect(server.has("cons_nour")?.where).toBeNull();
      });

      it("is only read when they cancelled it", async () => {
        const { user, server } = await open();
        const dialog = await pick(user, "Hana Aly");
        server.elsewhere("cons_hana", { status: "cancelled", whatsapp: null });
        await press(user, dialog, "Mark as done");
        expect((await within(dialog).findByRole("alert")).textContent).toBe(
          "Someone else changed this consultation while you had it open. This is how it is now.",
        );
        expect(within(dialog).getByText("Cancelled", { exact: true })).toBeTruthy();
        expect(within(dialog).queryByRole("textbox")).toBeNull();
        expect(server.has("cons_hana")?.status).toBe("cancelled");
      });

      it("is not cancelled either until it is looked at", async () => {
        const { user, server } = await open();
        const dialog = await pick(user, "Omar Said");
        server.elsewhere("cons_omar", { time: "19:00" });
        await press(user, dialog, "Cancel consultation");
        await press(user, await screen.findByRole("alertdialog"), "Cancel consultation");
        await within(dialog).findByRole("alert");
        expect(server.has("cons_omar")?.status).toBe("confirmed");
        await press(user, dialog, "Cancel consultation");
        const sure = await screen.findByRole("alertdialog");
        expect(within(sure).getByText(/^Monday 14 December, 7 pm\./)).toBeTruthy();
        await press(user, sure, "Cancel consultation");
        expect(await screen.findByText("Consultation cancelled")).toBeTruthy();
      });
    });

    it("takes a note about one whose day has passed", async () => {
      const { user, server } = await open();
      const dialog = await pick(user, "Hana Aly");
      expect([field("Day").value, field("Day").min]).toEqual(["2026-12-12", "2026-12-12"]);
      await user.clear(field("Note for the team"));
      await user.type(field("Note for the team"), "Came with two samples");
      await press(user, dialog, "Save");
      expect(await screen.findByText("Saved")).toBeTruthy();
      expect(server.has("cons_hana")).toMatchObject({
        day: "2026-12-12",
        teamNote: "Came with two samples",
      });
    });

    it("has no day to save or confirm until one is picked", async () => {
      const { user } = await open();
      const dialog = await pick(user, "Nour Hassan");
      setDay("");
      expect(screen.getByText("Pick a day")).toBeTruthy();
      for (const name of ["Save", "Confirm"]) {
        expect(within(dialog).getByRole<HTMLButtonElement>("button", { name }).disabled).toBe(true);
      }
    });

    it("still offers the times when the places left can't be loaded", async () => {
      const { user, server } = await open();
      server.failing.push(`GET ${PATH}`);
      await pick(user, "Nour Hassan");
      expect(await times(user)).toEqual({
        offered: ["11 am", "1 pm", "3 pm", "5 pm", "7 pm"],
        off: [],
      });
    });

    it("is cancelled once that is sure, and then only read", async () => {
      const { user, server } = await open();
      const dialog = await pick(user, "Omar Said");
      await press(user, dialog, "Cancel consultation");
      let sure = await screen.findByRole("alertdialog", {
        name: "Cancel Omar Said's consultation?",
      });
      expect(
        within(sure).getByText("Monday 14 December, 3 pm. They get an email about it."),
      ).toBeTruthy();
      await press(user, sure, "Keep it");
      expect(server.changes()).toEqual([]);

      await press(user, dialog, "Cancel consultation");
      sure = await screen.findByRole("alertdialog");
      await press(user, sure, "Cancel consultation");
      expect(await screen.findByText("Consultation cancelled")).toBeTruthy();
      expect(server.changes().map(({ path }) => path)).toEqual([`${PATH}/cons_omar/cancel`]);
      const after = screen.getByRole("dialog", { name: "Omar Said" });
      expect(told(after)).toEqual({
        Mobile: "+201000000003",
        Email: "nour@example.com",
        Language: "English",
        Added: "12 Dec 2026, 14:05, by the team",
        Where: "Video call",
        Planning: "A whole home",
        "The video call's link": "https://meet.example/abc",
        "Team's note": "Call him after 5",
      });
      expect(within(after).queryByRole("textbox")).toBeNull();
      await user.click(
        within(after).getAllByRole("button", { name: "Close" }).at(-1) as HTMLElement,
      );
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it.each([
      ["منى عادل", "Monday 14 December, 3 pm. They gave no email: tell them yourself."],
      ["Hana Aly", "Saturday 12 December, 1 pm. Its day has passed, so nobody is emailed."],
    ])("says who hears of it when %s's is cancelled", async (name, words) => {
      const { user } = await open();
      const dialog = await pick(user, name);
      await press(user, dialog, "Cancel consultation");
      const sure = await screen.findByRole("alertdialog");
      expect(within(sure).getByText(words)).toBeTruthy();
      await press(user, sure, "Keep it");
    });

    it("is marked as done from its day on", async () => {
      const { user, server } = await open();
      let dialog = await pick(user, "Omar Said");
      expect(within(dialog).queryByRole("button", { name: "Mark as done" })).toBeNull();
      await press(user, dialog, "Close");
      dialog = await pick(user, "Hana Aly");
      await press(user, dialog, "Mark as done");
      expect(await screen.findByText("Marked as done")).toBeTruthy();
      expect(server.has("cons_hana")?.status).toBe("done");
    });

    it("shows a cancelled one without what nobody typed", async () => {
      const { user } = await open();
      await user.click(screen.getByRole("button", { name: "Show done and cancelled" }));
      await screen.findByRole("region", { name: "Done and cancelled, the last 30 days" });
      const dialog = await pick(user, "Karim Nabil");
      expect(Object.keys(told(dialog))).toEqual([
        "Mobile",
        "Email",
        "Language",
        "Sent",
        "Their note",
        "Where",
        "Planning",
      ]);
    });

    /** Holds the answer to the next change until it is called. */
    const hold = (server: Server) => {
      let answer: () => void = () => undefined;
      globalThis.fetch = async (...given) => {
        if (given[1]?.method === "POST") {
          await new Promise<void>((resolve) => {
            answer = resolve;
          });
        }
        return server.fetch(...given);
      };
      return () => {
        answer();
      };
    };

    it("keeps what is typed while it is being saved, to save next", async () => {
      const { user, server } = await open();
      const dialog = await pick(user, "Nour Hassan");
      const answer = hold(server);
      await user.type(field("Note for the team"), "Call");
      await press(user, dialog, "Save");
      await user.type(field("Note for the team"), " again");
      answer();
      expect(await screen.findByText("Saved")).toBeTruthy();
      expect(server.has("cons_nour")?.teamNote).toBe("Call");
      expect(field("Note for the team").value).toBe("Call again");
      globalThis.fetch = server.fetch;
      await press(user, dialog, "Save");
      await waitFor(() => {
        expect(server.has("cons_nour")?.teamNote).toBe("Call again");
      });
    });

    it("stays closed when it was closed while being saved", async () => {
      const server = backend();
      const { user } = await open(server);
      const dialog = await pick(user, "Nour Hassan");
      const answer = hold(server);
      await press(user, dialog, "Save");
      await press(user, dialog, "Close");
      answer();
      expect(await screen.findByText("Saved")).toBeTruthy();
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("leaves another one opened meanwhile as it is", async () => {
      const server = backend();
      const { user } = await open(server);
      const dialog = await pick(user, "Nour Hassan");
      const answer = hold(server);
      await press(user, dialog, "Save");
      await press(user, dialog, "Close");
      await pick(user, "Omar Said");
      answer();
      expect(await screen.findByText("Saved")).toBeTruthy();
      expect(within(screen.getByRole("dialog")).getByText("Omar Said")).toBeTruthy();
    });
  });

  describe("one added by hand", () => {
    it("starts tomorrow at 3 pm, confirmed, and opens once it is kept", async () => {
      const { user, server } = await open();
      await user.click(screen.getByRole("button", { name: "Add by hand" }));
      const dialog = await screen.findByRole("dialog", { name: "Add a consultation" });
      const add = within(dialog).getByRole<HTMLButtonElement>("button", { name: "Add" });
      expect(add.disabled).toBe(true);
      expect(field("Day").value).toBe("2026-12-14");
      await user.type(field("Name"), "Laila Samir");
      expect(add.disabled).toBe(true);
      await user.type(field("Mobile"), "01000000009");
      await user.type(field("Email (optional)"), "laila@example.com");
      setDay("2026-12-13");
      await choose(user, "Time", "7 pm · 1 left");
      await choose(user, "Their language", "English");
      await user.click(within(dialog).getByRole("radio", { name: "Waiting" }));
      await user.click(add);

      expect(await screen.findByText("Consultation added")).toBeTruthy();
      expect(server.changes()).toMatchObject([
        {
          path: PATH,
          body: {
            name: "Laila Samir",
            mobile: "01000000009",
            email: "laila@example.com",
            locale: "en",
            status: "waiting",
            place: "showroom",
            plan: "piece",
            day: "2026-12-13",
            time: "19:00",
            where: "",
            teamNote: "",
          },
        },
      ]);
      expect(await screen.findByRole("dialog", { name: "Laila Samir" })).toBeTruthy();
    });

    it("can be left", async () => {
      const { user, server } = await open();
      await user.click(screen.getByRole("button", { name: "Add by hand" }));
      const dialog = await screen.findByRole("dialog", { name: "Add a consultation" });
      await press(user, dialog, "Cancel");
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(server.changes()).toEqual([]);
    });
  });

  describe("the calendar", () => {
    const tab = (user: User, name: string) => user.click(screen.getByRole("tab", { name }));
    /** The days of the week shown, each with its times' texts. */
    const week = () =>
      Object.fromEntries(
        screen.getAllByRole("listitem").map((day) => {
          const name = within(day).getByRole("heading").textContent;
          return [name, [...day.children].slice(1).map((time) => time.textContent)];
        }),
      );

    it("shows the week from Saturday, with each time's bookings and the places left", async () => {
      const { user } = await open();
      await tab(user, "Week");
      await screen.findByRole("heading", { name: "Sat 12 Dec" });
      expect(screen.getByRole("heading", { name: "Sat 12 Dec – Fri 18 Dec 2026" })).toBeTruthy();
      const days = week();
      expect(Object.keys(days)).toEqual([
        "Sat 12 Dec",
        "Sun 13 Dec · today",
        "Mon 14 Dec",
        "Tue 15 Dec",
        "Wed 16 Dec",
        "Thu 17 Dec",
        "Fri 18 Dec",
      ]);
      // A day that has passed has no places left to speak of.
      expect(days["Sat 12 Dec"]).toEqual([
        "11 am",
        "1 pmHana AlyVideo callWas it held?",
        "3 pm",
        "5 pm",
        "7 pm",
      ]);
      expect(days["Mon 14 Dec"]).toEqual([
        "11 am1 left",
        "1 pm1 left",
        "3 pmFullمنى عادلAt the showroomWaiting over a dayOmar SaidVideo callConfirmed",
        "5 pm1 left",
        "7 pm1 left",
      ]);
      // Karim's is cancelled: it is not there.
      expect(days["Wed 16 Dec"]?.[0]).toBe("11 am1 left");

      await user.click(screen.getByRole("button", { name: /Omar Said/ }));
      expect(await screen.findByRole("dialog", { name: "Omar Said" })).toBeTruthy();
    });

    it("counts the places left when several are held at the same time", async () => {
      const { user } = await open(backend([omar], { atOnce: 2 }));
      await tab(user, "Week");
      await screen.findByRole("heading", { name: "Mon 14 Dec" });
      expect(week()["Mon 14 Dec"]?.slice(1, 3)).toEqual([
        "1 pm2 left",
        "3 pm1 leftOmar SaidVideo callConfirmed",
      ]);
    });

    it("goes to the week before, the next, and back to today's", async () => {
      const { user } = await open();
      await tab(user, "Week");
      await user.click(screen.getByRole("button", { name: "The week before" }));
      expect(await screen.findByRole("button", { name: /Dina Ali/ })).toBeTruthy();
      expect(screen.getByRole("heading", { name: "Sat 5 Dec – Fri 11 Dec 2026" })).toBeTruthy();
      await user.click(screen.getByRole("button", { name: "Today" }));
      await user.click(screen.getByRole("button", { name: "The next week" }));
      await user.click(screen.getByRole("button", { name: "The next week" }));
      expect(
        await screen.findByRole("heading", { name: "Sat 26 Dec – Fri 1 Jan 2027" }),
      ).toBeTruthy();
    });

    it("shows the month in whole weeks, and a day opens its week", async () => {
      const crowd = [omar, hana, mona, nour].map((one) => ({ ...one, day: "2026-12-22" }));
      const { user } = await open(backend([...crowd, cancelled]));
      await tab(user, "Month");
      expect(screen.getByRole("heading", { name: "December 2026" })).toBeTruthy();
      const day = (name: string) => screen.findByRole("button", { name });
      await day("Saturday 28 November, 0 consultations");
      expect(screen.getAllByRole("listitem")).toHaveLength(35);
      const seen = (cell: HTMLElement) => cell.querySelector("[aria-hidden]")?.textContent;
      expect(seen(await day("Friday 1 January, 0 consultations, 5 left"))).toBe("15 left");
      const busy = await day("Tuesday 22 December, 4 consultations, 3 left");
      expect(seen(busy)).toBe("22411 am Nour Hassan1 pm Hana Aly+2 more3 left");
      await user.click(busy);
      expect(
        await screen.findByRole("heading", { name: "Sat 19 Dec – Fri 25 Dec 2026" }),
      ).toBeTruthy();
      expect(await screen.findByRole("button", { name: /Omar Said/ })).toBeTruthy();
    });

    it("says when a day of the month is full, and that one holds a consultation", async () => {
      const all = (["11:00", "13:00", "15:00", "17:00", "19:00"] as const).map((time, n) => ({
        ...omar,
        id: `cons_${String(n)}`,
        time,
        day: "2026-12-20",
      }));
      const { user } = await open(backend([...all, nour]));
      await tab(user, "Month");
      expect(
        await screen.findByRole("button", { name: "Sunday 20 December, 5 consultations, Full" }),
      ).toBeTruthy();
      expect(
        screen.getByRole("button", { name: "Tuesday 15 December, 1 consultation, 5 left" }),
      ).toBeTruthy();
    });

    it("goes to other months, as long as they are", async () => {
      const { user } = await open();
      await tab(user, "Month");
      await user.click(screen.getByRole("button", { name: "The next month" }));
      expect(screen.getByRole("heading", { name: "January 2027" })).toBeTruthy();
      await screen.findByRole("button", { name: "Saturday 26 December, 0 consultations, 5 left" });
      // Friday 1 to Sunday 31 January: six weeks, from 26 December to 5 February.
      expect(screen.getAllByRole("listitem")).toHaveLength(42);
      await user.click(screen.getByRole("button", { name: "The month before" }));
      await user.click(screen.getByRole("button", { name: "The month before" }));
      expect(screen.getByRole("heading", { name: "November 2026" })).toBeTruthy();
    });

    it("says it is loading until it comes", async () => {
      const { user } = await open();
      globalThis.fetch = () => new Promise(() => undefined);
      await tab(user, "Month");
      expect(screen.getByText("Loading the calendar…")).toBeTruthy();
    });

    it("says so when it can't be loaded", async () => {
      const { user, server } = await open();
      server.failing.push(`GET ${PATH}`);
      await tab(user, "Week");
      expect(
        await screen.findByText("The calendar could not be loaded. Reload the page to try again."),
      ).toBeTruthy();
    });
  });
});
