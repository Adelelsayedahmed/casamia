// Reads the emails the backend sent to Mailpit (feature 003, research R17), through its API at
// MAILPIT_URL (apps/backend/.env.test; docker-compose.dev.yml and CI run Mailpit).

const base = () => {
  const url = process.env.MAILPIT_URL;
  if (!url) throw new Error("Set MAILPIT_URL (apps/backend/.env.test) to read the emails");
  return url.replace(/\/$/, "");
};

/** An email as Mailpit keeps it. */
export interface Email {
  ID: string;
  Subject: string;
  From: { Name: string; Address: string };
  To: { Name: string; Address: string }[];
  HTML: string;
  Text: string;
}

async function json<T>(path: string): Promise<T> {
  const response = await fetch(`${base()}${path}`);
  if (!response.ok) throw new Error(`Mailpit answered ${String(response.status)} for ${path}`);
  return (await response.json()) as T;
}

/** Every email sent to this address, newest first, in full. */
export async function emailsTo(address: string): Promise<Email[]> {
  const { messages } = await json<{ messages: { ID: string }[] }>(
    `/api/v1/search?query=${encodeURIComponent(`to:"${address}"`)}`,
  );
  return Promise.all(messages.map(({ ID }) => json<Email>(`/api/v1/message/${ID}`)));
}

/** Waits for `count` emails to this address (up to `ms`), then answers them all. */
export async function waitForEmails(address: string, count = 1, ms = 20_000): Promise<Email[]> {
  const until = Date.now() + ms;
  for (;;) {
    const found = await emailsTo(address);
    if (found.length >= count || Date.now() > until) return found;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

/** A new address no other test writes to, so each test reads only its own emails. */
export function freshAddress(name: string): string {
  return `${name}+${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}@example.com`;
}

/** The address's emails whose subject is `subject`, waiting up to 20 s for one. */
export async function waitForEmail(address: string, subject: string): Promise<Email[]> {
  const until = Date.now() + 20_000;
  for (;;) {
    const found = (await emailsTo(address)).filter((email) => email.Subject === subject);
    if (found.length > 0 || Date.now() >= until) return found;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}
