/**
 * @jest-environment jsdom
 */
import { afterEach, beforeAll, describe, expect, it } from "@jest/globals";
import { Toaster } from "@medusajs/ui";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { browserShims, dismissMessages, fakeBackend } from "../../widgets/__tests__/jsdom";
import TeamPage, { config, type Person } from "../team/page";

// T014, US3, contracts/admin-api.md "Team", FR-019: the "Team" page: everyone with their role and
// where their account stands; a person added, invited again, given another role, switched off (asked
// first) and on. The backend's routes are played by a stand-in that keeps the list.
const adel: Person = {
  id: "staff_adel",
  email: "adel@casamia.test",
  name: "Adel Saad",
  role: "owner",
  status: "active",
  invitedUntil: null,
};
const salma: Person = { ...adel, id: "staff_salma", email: "salma@casamia.test", role: "sales" };
const active = { ...salma, name: "Salma Adel" };
// 22:30 UTC, the next day in Egypt.
const waiting: Person = {
  ...salma,
  name: null,
  status: "invited",
  invitedUntil: "2999-01-02T22:30:00.000Z",
};
const off: Person = { ...active, status: "off" };

function backend(others: Person[] = [active]) {
  let people = [adel, ...others];
  return fakeBackend(({ method, path, body }) => {
    if (method === "GET" && path === "/admin/team") return { status: 200, body: { people } };
    if (method !== "POST") return undefined;
    if (path === "/admin/team") {
      const { email, role } = body as Pick<Person, "email" | "role">;
      people = [...people, { ...waiting, id: "staff_new", email, role }];
      return { status: 201, body: { people } };
    }
    const [, id, invite] = /^\/admin\/team\/(\w+)(\/invite)?$/.exec(path) ?? [];
    if (id === undefined) return undefined;
    if (invite === undefined) {
      people = people.map((one) => (one.id === id ? { ...one, ...(body as object) } : one));
    }
    return { status: 200, body: { people } };
  });
}

async function open(server = backend()) {
  globalThis.fetch = server.fetch;
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  render(
    <>
      <Toaster />
      <TeamPage />
    </>,
  );
  await screen.findByRole("heading", { name: "Team" });
  return { user, server };
}
const cells = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole("cell")
        .slice(0, 4)
        .map((cell) => cell.textContent),
    );
const menu = async (user: ReturnType<typeof userEvent.setup>, who: string) => {
  await user.click(screen.getByRole("button", { name: `Change ${who}` }));
  return (await screen.findAllByRole("menuitem")).map((item) => item.textContent);
};
const pick = (user: ReturnType<typeof userEvent.setup>, item: string) =>
  user.click(screen.getByRole("menuitem", { name: item }));

describe("the Team page", () => {
  beforeAll(() => {
    browserShims({ create: () => "blob:x", revoke: () => undefined });
  });
  afterEach(dismissMessages);

  it("is in the menu as Team, for the Owner", () => {
    expect(config).toMatchObject({ label: "Team", permissions: ["casamia_team:read"] });
  });

  it("says it is loading, then lists everyone with their role and account", async () => {
    const server = backend([
      active,
      waiting,
      { ...waiting, id: "staff_late", role: "workshop", invitedUntil: "2026-12-01T10:00:00.000Z" },
      off,
    ]);
    globalThis.fetch = server.fetch;
    render(<TeamPage />);
    expect(screen.getByText("Loading the team…")).toBeTruthy();
    await screen.findByRole("heading", { name: "Team" });
    expect(cells()).toEqual([
      ["Adel Saad", "adel@casamia.test", "Owner", "Active"],
      ["Salma Adel", "salma@casamia.test", "Sales", "Active"],
      ["–", "salma@casamia.test", "Sales", "Invited, until 3 Jan 2999"],
      ["–", "salma@casamia.test", "Workshop", "Invitation ended 1 Dec 2026"],
      ["Salma Adel", "salma@casamia.test", "Sales", "Switched off"],
    ]);
  });

  it("says so when the team can't be loaded", async () => {
    const server = backend();
    server.failing.push("GET /admin/team");
    globalThis.fetch = server.fetch;
    render(<TeamPage />);
    expect(
      await screen.findByText("The team could not be loaded. Reload the page to try again."),
    ).toBeTruthy();
  });

  it("adds a person with a role, says what each role opens, and shows them invited", async () => {
    const { user, server } = await open();
    await user.click(screen.getByRole("button", { name: "Add a person" }));
    const drawer = await screen.findByRole("dialog", { name: "Add a person" });
    const roles = within(drawer).getAllByRole("radio");
    expect(roles.map((role) => role.getAttribute("aria-checked"))).toEqual([
      "false",
      "true",
      "false",
    ]);
    expect(
      within(drawer).getByText("Only the pieces to make. No customers or prices"),
    ).toBeTruthy();
    await user.type(within(drawer).getByRole("textbox", { name: "Email" }), "hany@casamia.test");
    await user.click(within(drawer).getByRole("radio", { name: "Workshop" }));
    await user.click(within(drawer).getByRole("button", { name: "Send invitation" }));

    expect(await screen.findByText("Invitation sent to hany@casamia.test")).toBeTruthy();
    expect(server.changes().map(({ path, body }) => [path, body])).toEqual([
      ["/admin/team", { email: "hany@casamia.test", role: "workshop" }],
    ]);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(cells()[2]).toEqual(["–", "hany@casamia.test", "Workshop", "Invited, until 3 Jan 2999"]);
  });

  it("says why a person can't be added, and keeps the form as it was", async () => {
    const { user, server } = await open();
    server.failing.push("POST /admin/team");
    server.refusal.message = "This email is already on the team";
    await user.click(screen.getByRole("button", { name: "Add a person" }));
    await user.type(await screen.findByRole("textbox", { name: "Email" }), "salma@casamia.test");
    await user.click(screen.getByRole("button", { name: "Send invitation" }));
    expect(await screen.findByText("This email is already on the team")).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Email" }).value).toBe(
      "salma@casamia.test",
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  it("changes a role, the person's own filled in", async () => {
    const { user, server } = await open();
    expect(await menu(user, "Salma Adel")).toEqual(["Change role", "Switch off"]);
    await pick(user, "Change role");
    const drawer = await screen.findByRole("dialog", { name: "Change role · Salma Adel" });
    expect(within(drawer).queryByRole("textbox")).toBeNull();
    expect(within(drawer).getByRole("radio", { name: "Sales" }).getAttribute("aria-checked")).toBe(
      "true",
    );
    await user.click(within(drawer).getByRole("radio", { name: "Workshop" }));
    await user.click(within(drawer).getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Salma Adel is now Workshop")).toBeTruthy();
    expect(server.changes().map(({ path, body }) => [path, body])).toEqual([
      ["/admin/team/staff_salma", { role: "workshop" }],
    ]);
    expect(cells()[1]?.[2]).toBe("Workshop");
  });

  it("asks before it switches someone off, then does it", async () => {
    const { user, server } = await open();
    await menu(user, "Salma Adel");
    await pick(user, "Switch off");
    const question = await screen.findByRole("alertdialog", { name: "Switch off Salma Adel?" });
    expect(question.textContent).toContain("from their next click");
    await user.click(within(question).getByRole("button", { name: "Cancel" }));
    expect(server.changes()).toEqual([]);

    await menu(user, "Salma Adel");
    await pick(user, "Switch off");
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Switch off" }),
    );
    expect(await screen.findByText("Salma Adel is switched off")).toBeTruthy();
    expect(server.changes().map(({ path, body }) => [path, body])).toEqual([
      ["/admin/team/staff_salma", { status: "off" }],
    ]);
    expect(cells()[1]?.[3]).toBe("Switched off");
  });

  it("says why the last owner stays", async () => {
    const { user, server } = await open();
    server.failing.push("POST /admin/team/staff_adel");
    server.refusal.message = "The team always has an owner. Make someone else an owner first";
    await menu(user, "Adel Saad");
    await pick(user, "Switch off");
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Switch off" }),
    );
    expect(
      await screen.findByText("The team always has an owner. Make someone else an owner first"),
    ).toBeTruthy();
    expect(cells()[0]?.[3]).toBe("Active");
  });

  it("switches someone on again", async () => {
    const { user, server } = await open(backend([off]));
    expect(await menu(user, "Salma Adel")).toEqual(["Change role", "Switch on"]);
    await pick(user, "Switch on");
    expect(await screen.findByText("Salma Adel is switched on")).toBeTruthy();
    expect(server.changes().map(({ path, body }) => [path, body])).toEqual([
      ["/admin/team/staff_salma", { status: "active" }],
    ]);
  });

  it("sends an invitation again, or ends it, for someone who has not joined", async () => {
    const { user, server } = await open(backend([waiting]));
    expect(await menu(user, "salma@casamia.test")).toEqual([
      "Change role",
      "Send the invitation again",
      "Switch off",
    ]);
    await pick(user, "Send the invitation again");
    expect(await screen.findByText("Invitation sent again to salma@casamia.test")).toBeTruthy();
    expect(server.changes().map(({ path }) => path)).toEqual(["/admin/team/staff_salma/invite"]);

    await menu(user, "salma@casamia.test");
    await pick(user, "Switch off");
    const question = await screen.findByRole("alertdialog", {
      name: "Switch off salma@casamia.test?",
    });
    expect(question.textContent).toContain("Their invitation stops working");
    await user.click(within(question).getByRole("button", { name: "Switch off" }));
    expect(await screen.findByText("salma@casamia.test is switched off")).toBeTruthy();

    await menu(user, "salma@casamia.test");
    await pick(user, "Change role");
    expect(
      await screen.findByRole("dialog", { name: "Change role · salma@casamia.test" }),
    ).toBeTruthy();
    await user.click(screen.getByRole("radio", { name: "Owner" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("salma@casamia.test is now Owner")).toBeTruthy();
    await menu(user, "salma@casamia.test");
    await pick(user, "Switch on");
    expect(await screen.findByText("salma@casamia.test is switched on")).toBeTruthy();
  });
});
