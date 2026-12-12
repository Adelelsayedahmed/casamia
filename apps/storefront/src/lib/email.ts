// Whether text looks like an email address (the newsletter, the booking drawer): something, an @,
// a domain with a dot, and no spaces. Real checking happens when the first email is sent.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isEmail(text: string): boolean {
  return EMAIL.test(text);
}
