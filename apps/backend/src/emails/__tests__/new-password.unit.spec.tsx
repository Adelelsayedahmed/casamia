import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import { loadTexts } from "../format";
import { NewPasswordEmail, newPasswordSubject } from "../new-password";
import { wordsOf } from "./example-order";

// T013, US3, contracts/emails.md "New password", FR-020: to a person of the team who pressed "Reset"
// on the sign-in page; it says how long the link works, and that nothing changes if they didn't.
const LINK = "http://localhost:9000/app/reset-password?token=abc.def";

describe("the email for a new password", () => {
  beforeAll(loadTexts);

  it("says what it is in its subject", () => {
    expect(newPasswordSubject()).toBe("A new password for Casamia's back office");
  });

  it("says for whom, until when, and what to do if it wasn't them, with the link", async () => {
    const page = await render(<NewPasswordEmail email="salma@casamia.test" link={LINK} />);
    expect(page).toMatch(/<html lang="en" dir="ltr"/);
    expect(page).toContain(`href="${LINK}"`);
    const words = wordsOf(page);
    expect(words).toContain("For salma@casamia.test");
    expect(words).toContain("The link works once, for 15 minutes");
    expect(words).toContain("Choose a new password");
    expect(words).toContain(
      "If you didn't ask for this, do nothing: your password stays as it is.",
    );
  });
});
