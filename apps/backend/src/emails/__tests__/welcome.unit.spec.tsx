import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import { loadTexts } from "../format";
import { WelcomeEmail, type WelcomeProps, welcomeSubject } from "../welcome";
import { wordsOf } from "./example-order";

// T134, US8, contracts/emails.md "Welcome", Adel's pick A (24 Dec 2026): like the other emails,
// words and "Explore the shop" as a button, no photo; at the foot why it came and "Unsubscribe".
const UNSUBSCRIBE =
  "http://localhost:3000/en/newsletter/unsubscribe?e=mona%40example.com&k=abc_DEF-123";
const props = (changes: Partial<WelcomeProps> = {}): WelcomeProps => ({
  locale: "en",
  email: "mona@example.com",
  shop: "http://localhost:3000/en",
  unsubscribe: UNSUBSCRIBE,
  ...changes,
});
const html = (p: WelcomeProps) => render(<WelcomeEmail {...p} />);

describe("Welcome", () => {
  beforeAll(loadTexts);

  it("has its subject in both languages", () => {
    expect(welcomeSubject(props())).toBe("Welcome to Casamia");
    expect(welcomeSubject(props({ locale: "ar" }))).toBe("أهلًا بك في كازاميا");
  });

  it("thanks, leads to the shop, and ends with why it came and the unsubscribe link", async () => {
    const page = await html(props());
    expect(page).toMatch(/<html lang="en" dir="ltr"/);
    expect(page).toContain('href="http://localhost:3000/en"');
    expect(page).toContain(`href="${UNSUBSCRIBE.replaceAll("&", "&amp;")}"`);
    expect(page).not.toContain("<img");
    const words = wordsOf(page);
    expect(words).toContain("Welcome to Casamia");
    expect(words).toContain(
      "Thank you for signing up. We'll write when there are new pieces and fabrics to see.",
    );
    expect(words).toContain("Explore the shop");
    expect(words).toContain(
      "You're receiving this because \u2068mona@example.com\u2069 signed up for our newsletter.",
    );
    expect(words).toContain("Unsubscribe");
  });

  it("runs right to left in Arabic, the address keeping its own direction", async () => {
    const page = await html(
      props({
        locale: "ar",
        shop: "http://localhost:3000/ar",
        unsubscribe: UNSUBSCRIBE.replace("/en/", "/ar/"),
      }),
    );
    expect(page).toMatch(/<html lang="ar" dir="rtl"/);
    expect(page).toContain('href="http://localhost:3000/ar"');
    const words = wordsOf(page);
    expect(words).toContain("أهلًا بك في كازاميا");
    expect(words).toContain("شكرًا لاشتراكك. سنراسلك حين تصل قطع وأقمشة جديدة.");
    expect(words).toContain("تصفّح المتجر");
    expect(words).toContain(
      "تصلك هذه الرسالة لأن \u2068mona@example.com\u2069 اشترك في نشرتنا البريدية.",
    );
    expect(words).toContain("إلغاء الاشتراك");
  });

  it("the plain text has the shop and the unsubscribe link", async () => {
    const text = await render(<WelcomeEmail {...props()} />, { plainText: true });
    expect(text).toContain("http://localhost:3000/en");
    expect(text).toContain(UNSUBSCRIBE);
  });
});
