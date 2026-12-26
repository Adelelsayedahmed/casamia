import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import {
  ConsultationEmail,
  type ConsultationProps,
  consultationSubject,
  consultationWhatsapp,
} from "../consultation";
import { loadTexts } from "../format";
import { wordsOf } from "./example-order";

// T069, US4, FR-023, FR-025, contracts/emails.md "Consultation received", "confirmed, moved,
// cancelled": the visitor's own emails, in the language they booked in, with the place, the day, the
// time and the address or the call's link; and the ready WhatsApp message of a confirmed one.
// 10 January 2027 is a Sunday.
const props = (changes: Partial<ConsultationProps> = {}): ConsultationProps => ({
  what: "received",
  locale: "en",
  name: "Mona Hassan",
  place: "home",
  day: "2027-01-10",
  time: "15:00",
  where: null,
  ...changes,
});
const arabic = (changes: Partial<ConsultationProps> = {}) =>
  props({ locale: "ar", name: "منى حسن", ...changes });
const html = (p: ConsultationProps) => render(<ConsultationEmail {...p} />);
const ADDRESS = "12 Fawzy Moaz Street, Smouha, third floor";
const LINK = "https://meet.example.com/abc-defg-hij";

describe("a consultation's emails to its visitor", () => {
  beforeAll(loadTexts);

  it("say that the request came and the team will call, with what was asked for", async () => {
    expect(consultationSubject(props())).toBe("We've received your consultation request");
    const page = await html(props());
    expect(page).toMatch(/<html lang="en" dir="ltr"/);
    const words = wordsOf(page);
    expect(words).toContain("Thank you, Mona");
    expect(words).toContain("We'll call you within a day to confirm it.");
    expect(words).toContain("Where In your home Day Sunday 10 January Time 3 pm");
    expect(words).not.toMatch(/Address|Link|To change or cancel it/);
  });

  it("say it is confirmed, with the address to be visited at", async () => {
    const confirmed = props({ what: "confirmed", where: ADDRESS });
    expect(consultationSubject(confirmed)).toBe(
      "Your consultation is confirmed: Sunday 10 January, 3 pm",
    );
    const words = wordsOf(await html(confirmed));
    expect(words).toContain("Your consultation is confirmed Hello Mona.");
    expect(words).toContain(
      `Where In your home Day Sunday 10 January Time 3 pm Address ${ADDRESS}`,
    );
    expect(words).toContain("To change or cancel it, message us on WhatsApp.");
  });

  it("say it has changed, with the call's link to press", async () => {
    const moved = props({ what: "moved", place: "video", time: "11:00", where: LINK });
    expect(consultationSubject(moved)).toBe(
      "Your consultation has changed: Sunday 10 January, 11 am",
    );
    const page = await html(moved);
    expect(page).toContain(`href="${LINK}"`);
    const words = wordsOf(page);
    expect(words).toContain("in place of what we sent you before");
    expect(words).toContain(`Where By video call Day Sunday 10 January Time 11 am Link ${LINK}`);
    expect(words).toContain("To change or cancel it");
  });

  it("say it is cancelled, without the address", async () => {
    const cancelled = props({ what: "cancelled", place: "showroom", where: ADDRESS });
    expect(consultationSubject(cancelled)).toBe("Your consultation is cancelled");
    const words = wordsOf(await html(cancelled));
    expect(words).toContain("If you'd like another time, message us on WhatsApp");
    expect(words).toContain("Where At our showroom Day Sunday 10 January Time 3 pm");
    expect(words).not.toContain(ADDRESS);
    expect(words).not.toContain("To change or cancel it");
  });

  it.each([
    ["received", "استلمنا طلب استشارتك", "شكرًا، منى"],
    [
      "confirmed",
      "تم تأكيد موعد استشارتك: الأحد 10 يناير، الساعة 3 مساءً",
      "أهلًا منى. يسعدنا لقاؤك.",
    ],
    [
      "moved",
      "تغيّر موعد استشارتك: الأحد 10 يناير، الساعة 3 مساءً",
      "أهلًا منى. هذا ما اتفقنا عليه الآن",
    ],
    ["cancelled", "تم إلغاء موعد استشارتك", "أهلًا منى. تم إلغاء موعد الاستشارة التالي."],
  ] as const)(
    "run right to left in Arabic, with Western digits (%s)",
    async (what, subject, lead) => {
      const mail = arabic({ what });
      expect(consultationSubject(mail)).toBe(subject);
      const page = await html(mail);
      expect(page).toMatch(/<html lang="ar" dir="rtl"/);
      const words = wordsOf(page);
      expect(words).toContain(lead);
      expect(words).toContain("المكان في بيتك اليوم الأحد 10 يناير الساعة 3 مساءً");
      expect(words).not.toMatch(/[٠-٩]/);
    },
  );

  it("read the morning in Arabic too", async () => {
    expect(wordsOf(await html(arabic({ time: "11:00" })))).toContain("الساعة 11 صباحًا");
  });
});

describe("the WhatsApp message of a confirmed consultation", () => {
  beforeAll(loadTexts);

  it("gives the place, the day, the time and the address, in English", () => {
    expect(consultationWhatsapp(props({ where: ADDRESS }))).toBe(
      [
        "Hello Mona, this is Casamia.",
        "Your free consultation is confirmed: Sunday 10 January, 3 pm, in your home.",
        `Address: ${ADDRESS}`,
        "If you need another time, just reply here.",
      ].join("\n\n"),
    );
  });

  it("gives the call's link, and in Arabic", () => {
    expect(consultationWhatsapp(arabic({ place: "video", where: LINK }))).toBe(
      [
        "أهلًا منى، معك كازاميا.",
        "تم تأكيد موعد استشارتك المجانية: الأحد 10 يناير، الساعة 3 مساءً، بمكالمة فيديو.",
        `رابط المكالمة: ${LINK}`,
        "إذا أردت موعدًا آخر، يكفي أن ترد هنا.",
      ].join("\n\n"),
    );
  });

  it("leaves the address out until there is one", () => {
    const text = consultationWhatsapp(props({ place: "showroom" }));
    expect(text).toContain("at our showroom.");
    expect(text).not.toMatch(/Address|link/);
  });
});
