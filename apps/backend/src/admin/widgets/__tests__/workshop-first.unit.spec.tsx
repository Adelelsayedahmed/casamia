/**
 * @jest-environment jsdom
 */
import { describe, expect, it } from "@jest/globals";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter, Navigate, Route, Routes } from "react-router-dom";
import { fakeBackend, InMedusa } from "./jsdom";
import WorkshopFirst, { config } from "../workshop-first";

// Feature 005 T036, research R2: Medusa opens the Workshop's profile when they sign in; they are sent
// on to their list, once.
const open = (may: string[]) => {
  const server = fakeBackend(() => undefined, may);
  globalThis.fetch = server.fetch;
  const Profile = () => (
    <>
      <WorkshopFirst />
      <h1>Profile</h1>
    </>
  );
  return render(
    <InMedusa>
      <MemoryRouter initialEntries={["/"]}>
        <Link to="/profile">My profile</Link>
        <Routes>
          <Route path="/" element={<Navigate to="/profile" replace />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/settings" element={<Navigate to="/profile" replace />} />
          <Route
            path="/workshop"
            element={
              <>
                <h1>Workshop</h1>
                <Link to="/settings">Settings</Link>
              </>
            }
          />
        </Routes>
      </MemoryRouter>
    </InMedusa>,
  );
};
const page = () => screen.getByRole("heading").textContent;
/** Long enough for the permissions to come. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 100));

describe("the Workshop's first page", () => {
  it("is asked on the profile page", () => {
    expect(config.zone).toBe("profile.details.before");
  });

  it("stays the profile for everyone else", async () => {
    const { unmount } = open(["order:read", "casamia_workshop:read"]);
    await settle();
    expect(page()).toBe("Profile");
    unmount();
    open([]);
    await settle();
    expect(page()).toBe("Profile");
  });

  it("is the list of orders to make, and the profile when they open it themselves", async () => {
    open(["casamia_workshop:read"]);
    const user = userEvent.setup();
    await waitFor(() => {
      expect(page()).toBe("Workshop");
    });
    await user.click(screen.getByRole("link", { name: "My profile" }));
    await settle();
    expect(page()).toBe("Profile");
  });

  it("is not forced on them again: Settings opens the profile", async () => {
    open(["casamia_workshop:read"]);
    await settle();
    expect(page()).toBe("Profile");
  });
});
