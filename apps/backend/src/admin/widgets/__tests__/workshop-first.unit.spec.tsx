/**
 * @jest-environment jsdom
 */
import { beforeEach, describe, expect, it } from "@jest/globals";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter, Navigate, Route, Routes } from "react-router-dom";
import { landed, opensElsewhere, signingIn } from "../../lib/workshop-landing";
import WorkshopFirst, { config } from "../workshop-first";
import WorkshopSignIn, { config as signInConfig } from "../workshop-sign-in";
import { fakeBackend, InMedusa } from "./jsdom";

// Feature 005 T036, research R2: Medusa opens the Workshop's profile when they sign in; they are sent
// on to their list, once for each sign-in.

/** The back office as someone with these permissions opens it. */
const open = async (may: string[]) => {
  const server = fakeBackend(() => undefined, may);
  let asked = 0;
  globalThis.fetch = (...call: Parameters<typeof server.fetch>) => {
    asked += 1;
    return server.fetch(...call);
  };
  const Profile = () => (
    <>
      <WorkshopFirst />
      <h1>Profile</h1>
    </>
  );
  render(
    <InMedusa>
      <MemoryRouter initialEntries={["/"]}>
        <Link to="/profile">My profile</Link>
        <Link to="/settings">Settings</Link>
        <Link to="/login">Sign out</Link>
        <Routes>
          <Route path="/" element={<Navigate to="/profile" replace />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/settings" element={<Navigate to="/profile" replace />} />
          <Route path="/workshop" element={<h1>Workshop</h1>} />
          <Route
            path="/login"
            element={
              <>
                <WorkshopSignIn />
                <h1>Sign in</h1>
                <Link to="/">Continue</Link>
              </>
            }
          />
        </Routes>
      </MemoryRouter>
    </InMedusa>,
  );
  // What they may do has come, and been acted on.
  await waitFor(() => {
    expect(asked).toBe(1);
  });
  await screen.findByRole("heading");
};
const lands = (heading: string) =>
  waitFor(() => {
    expect(screen.getByRole("heading").textContent).toBe(heading);
  });
const go = (link: string) => userEvent.setup().click(screen.getByRole("link", { name: link }));

describe("the Workshop's first page", () => {
  beforeEach(signingIn);

  it("is asked on the profile page, and again at each sign-in", () => {
    expect(config.zone).toBe("profile.details.before");
    expect(signInConfig.zone).toBe("login.before");
  });

  it("is the list of orders to make, and the profile when they open it themselves", async () => {
    await open(["casamia_workshop:read"]);
    await lands("Workshop");
    await go("My profile");
    await lands("Profile");
  });

  it("is not forced on them again: Settings opens the profile", async () => {
    await open(["casamia_workshop:read"]);
    await lands("Workshop");
    await go("Settings");
    await lands("Profile");
  });

  it("is the list again after signing out and in, on the same screen", async () => {
    await open(["casamia_workshop:read"]);
    await lands("Workshop");
    await go("Sign out");
    await lands("Sign in");
    await go("Continue");
    await lands("Workshop");
  });

  it("is the profile when they opened its own address", async () => {
    expect(opensElsewhere("/app/settings/profile")).toBe(false);
    expect(opensElsewhere("/app")).toBe(true);
    // As it then starts.
    landed();
    await open(["casamia_workshop:read"]);
    await go("Settings");
    await lands("Profile");
  });

  it.each([
    ["Sales", ["order:read", "casamia_workshop:read"]],
    ["someone who may do nothing", []],
  ])("stays the profile for %s", async (_, may) => {
    await open(may);
    await go("Settings");
    await lands("Profile");
  });
});
