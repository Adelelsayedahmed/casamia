import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import { loadTexts } from "../format";
import { SignInLinkEmail, type SignInLinkProps, signInLinkSubject } from "../sign-in-link";
import { wordsOf } from "./example-order";

// T109, US6, contracts/emails.md "Sign-in link", Adel's pick A (23 Dec 2026): "Sign in" as a
// button, the link written out under it, that it works once within 30 minutes, and "ignore this
// email if you didn't ask".
const LINK =
  "http://localhost:3000/en/account/sign-in/link?email=mona%40example.com&key=abc_DEF-123&next=%2Fen%2Faccount";
const props = (changes: Partial<SignInLinkProps> = {}): SignInLinkProps => ({
  locale: "en",
  link: LINK,
  ...changes,
});
const html = (p: SignInLinkProps) => render(<SignInLinkEmail {...p} />);
const escaped = LINK.replaceAll("&", "&amp;");

describe("Sign-in link", () => {
  beforeAll(loadTexts);

  it("has its subject in both languages", () => {
    expect(signInLinkSubject(props())).toBe("Your link to sign in to Casamia");
    expect(signInLinkSubject(props({ locale: "ar" }))).toBe("رابط تسجيل الدخول إلى كازاميا");
  });

  it("has the button and the link written out, that it works once in 30 minutes, and to ignore it if not asked", async () => {
    const page = await html(props());
    expect(page).toMatch(/<html lang="en" dir="ltr"/);
    expect(page.split(`href="${escaped}"`)).toHaveLength(3);
    const words = wordsOf(page);
    expect(words).toContain("Sign in to Casamia");
    expect(words).toContain("Press the button to sign in. The link works once, within 30 minutes.");
    expect(words).toContain("Sign in");
    expect(words).toContain("Or copy this link into your browser:");
    // The link as written in the page (a browser shows "&").
    expect(words).toContain(escaped);
    expect(words).toContain(
      "If you didn't ask to sign in, you can ignore this email: nobody can sign in without this link.",
    );
  });

  it("runs right to left in Arabic, with the link left to right", async () => {
    const page = await html(props({ locale: "ar", link: LINK.replace("/en/", "/ar/") }));
    expect(page).toMatch(/<html lang="ar" dir="rtl"/);
    expect(page).toMatch(/<a[^>]*dir="ltr"[^>]*>http:\/\/localhost:3000\/ar\/account/);
    const words = wordsOf(page);
    expect(words).toContain("تسجيل الدخول إلى كازاميا");
    expect(words).toContain("اضغط الزر لتسجيل الدخول. يعمل الرابط مرة واحدة خلال 30 دقيقة.");
    expect(words).toContain("أو انسخ هذا الرابط في متصفحك:");
    expect(words).toContain(
      "إذا لم تطلب تسجيل الدخول، تجاهل هذه الرسالة: لا يمكن لأحد تسجيل الدخول بدون هذا الرابط.",
    );
  });

  it("the plain text has the link", async () => {
    const text = await render(<SignInLinkEmail {...props()} />, { plainText: true });
    expect(text).toContain(LINK);
  });
});
