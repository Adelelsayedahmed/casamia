// The emails the backend sent, read from Mailpit's API (feature 003, research R17): locally
// docker-compose.dev.yml's Mailpit, in CI the workflow's service. MAILPIT_URL is its address.
import { type APIRequestContext, expect } from "@playwright/test";

export interface Email {
  ID: string;
  Subject: string;
  To: { Address: string }[];
  Created: string;
}

function mailpitUrl(): string {
  const url = process.env.MAILPIT_URL;
  if (!url) throw new Error("Set MAILPIT_URL to read the emails (see .github/workflows/ci.yml).");
  return url.replace(/\/$/, "");
}

/**
 * The emails whose subject holds `subject`, newest first, to `to` when given: "order 28" is also in
 * "order 282", which another database sharing the inbox may have.
 */
export async function emailsAbout(
  api: APIRequestContext,
  subject: string,
  to?: string,
): Promise<Email[]> {
  const answer = await api.get(`${mailpitUrl()}/api/v1/search`, {
    params: { query: `subject:"${subject}"${to === undefined ? "" : ` to:"${to}"`}` },
  });
  expect(answer.status()).toBe(200);
  return ((await answer.json()) as { messages: Email[] }).messages;
}

/** The emails sent to `address`, newest first. */
export async function emailsTo(api: APIRequestContext, address: string): Promise<Email[]> {
  const answer = await api.get(`${mailpitUrl()}/api/v1/search`, {
    params: { query: `to:"${address}"` },
  });
  expect(answer.status()).toBe(200);
  return ((await answer.json()) as { messages: Email[] }).messages;
}

/**
 * Waits up to `timeout` ms for exactly one email about `subject` sent since `since` (the inbox is
 * shared with other tests), to `to` when given, and gives it.
 */
export async function oneEmailAbout(
  api: APIRequestContext,
  subject: string,
  { since, to, timeout = 120_000 }: { since: Date; to?: string; timeout?: number },
): Promise<Email> {
  let found: Email[] = [];
  await expect
    .poll(
      async () => {
        found = (await emailsAbout(api, subject, to)).filter(
          (email) => new Date(email.Created).getTime() >= since.getTime() - 1_000,
        );
        return found.length;
      },
      { timeout, intervals: [1_000, 2_000, 5_000] },
    )
    .toBe(1);
  return found[0] as Email;
}

/** An email's HTML. */
export async function htmlOf(api: APIRequestContext, email: Email): Promise<string> {
  const answer = await api.get(`${mailpitUrl()}/api/v1/message/${email.ID}`);
  expect(answer.status()).toBe(200);
  return ((await answer.json()) as { HTML: string }).HTML;
}

/** An email's words without markup. */
export async function textOf(api: APIRequestContext, email: Email): Promise<string> {
  const answer = await api.get(`${mailpitUrl()}/api/v1/message/${email.ID}`);
  expect(answer.status()).toBe(200);
  return ((await answer.json()) as { Text: string }).Text;
}
