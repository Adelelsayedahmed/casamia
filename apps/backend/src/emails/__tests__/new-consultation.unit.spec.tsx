import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import { loadTexts } from "../format";
import {
  NewConsultationEmail,
  type NewConsultationProps,
  newConsultationSubject,
} from "../new-consultation";
import { wordsOf } from "./example-order";

// T069, US4, FR-023, contracts/emails.md "New consultation", to the team in English, plain like
// "New order" (Adel's pick, 22 Dec 2026): everything the visitor chose and typed, that it waits,
// and the booking in the back office. 10 January 2027 is a Sunday.
const LINK = "http://localhost:9000/app/consultations?open=cons_1";
const props = (changes: Partial<NewConsultationProps> = {}): NewConsultationProps => ({
  name: "منى حسن",
  mobile: "+20 10 1234 5678",
  email: "mona@example.com",
  place: "home",
  plan: "room",
  day: "2027-01-10",
  time: "15:00",
  note: "غرفة المعيشة، حوالي 5 في 4 متر",
  locale: "ar",
  link: LINK,
  ...changes,
});
const html = (p: NewConsultationProps) => render(<NewConsultationEmail {...p} />);

describe("New consultation", () => {
  beforeAll(loadTexts);

  it("has who and when in its subject", () => {
    expect(newConsultationSubject(props({ name: "Mona Hassan" }))).toBe(
      "New consultation: Mona Hassan, Sunday 10 January, 3 pm",
    );
  });

  it("says everything in the booking, that it waits and must be called, with its link", async () => {
    const page = await html(props());
    expect(page).toMatch(/<html lang="en" dir="ltr"/);
    expect(page).toContain(`href="${LINK}"`);
    const words = wordsOf(page);
    for (const row of [
      "Name منى حسن",
      "Mobile +20 10 1234 5678",
      "Email mona@example.com",
      "Where In their home",
      "Planning A room",
      "Day and time Sunday 10 January, 3 pm",
      "Their note غرفة المعيشة، حوالي 5 في 4 متر",
      "Language Arabic",
      "Status Waiting",
      "The site promises them a call within a day.",
      "Open in the back office",
    ]) {
      expect(words).toContain(row);
    }
    // The name and the note keep their own direction inside the English email.
    expect(page.match(/dir="auto"/g)).toHaveLength(2);
  });

  it("says when there is no email and no note", async () => {
    const words = wordsOf(
      await html(
        props({ email: null, note: null, place: "showroom", plan: "piece", locale: "en" }),
      ),
    );
    expect(words).toContain("Email None left");
    expect(words).toContain("Their note None");
    expect(words).toContain("Where At the showroom Planning One piece");
    expect(words).toContain("Language English");
  });

  it("names the call and the whole home", async () => {
    expect(wordsOf(await html(props({ place: "video", plan: "home" })))).toContain(
      "Where By video call Planning A whole home",
    );
  });
});
