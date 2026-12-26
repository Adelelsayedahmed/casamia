import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import { loadTexts } from "../format";
import { InvitationEmail, type InvitationProps, invitationSubject } from "../invitation";
import { wordsOf } from "./example-order";

// T013, US3, contracts/emails.md "Invitation", FR-019, FR-020: to a person the Owner added, in
// English like every email of the team's.
const LINK = "http://localhost:9000/app/invite?token=abc.def";
const props: InvitationProps = {
  by: "Adel Saad",
  role: "sales",
  email: "salma@casamia.test",
  // 00:30 on 3 January in Egypt, still the 2nd in UTC.
  until: "2027-01-02T22:30:00.000Z",
  link: LINK,
};

describe("the invitation", () => {
  beforeAll(loadTexts);

  it("says what it is in its subject", () => {
    expect(invitationSubject()).toBe("You're invited to Casamia's back office");
  });

  it("says who invited, the role, the email to sign in with and until when, with the link", async () => {
    const page = await render(<InvitationEmail {...props} />);
    expect(page).toMatch(/<html lang="en" dir="ltr"/);
    expect(page).toContain(`href="${LINK}"`);
    const words = wordsOf(page);
    expect(words).toContain("Invited by Adel Saad");
    expect(words).toContain("Your role Sales: orders, payments, customers, stock and reviews");
    expect(words).toContain("You sign in with salma@casamia.test");
    expect(words).toContain("The link works once, until 3 January 2027");
    expect(words).toContain("Choose a password");
    expect(words).toContain("If you weren't expecting this, do nothing");
  });

  it("names each role by what it does", async () => {
    for (const [role, said] of [
      ["owner", "Owner: everything"],
      ["workshop", "Workshop: the pieces to make"],
    ] as const) {
      expect(wordsOf(await render(<InvitationEmail {...props} role={role} />))).toContain(said);
    }
  });
});
