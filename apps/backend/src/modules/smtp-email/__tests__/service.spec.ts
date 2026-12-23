import { describe, expect, it } from "@jest/globals";
import { emailsTo, freshAddress, waitForEmails } from "../../../../integration-tests/mailpit";
import SmtpEmailService from "../service";

// T042, research R9: the provider sends through SMTP to Mailpit (MAILPIT_URL, SMTP_* in
// apps/backend/.env.test); a refused send throws, so Medusa marks the notification `failure`, and
// so does an email without its content (one that could not be made).
const smtp = (port = Number(process.env.SMTP_PORT)) =>
  new SmtpEmailService(
    {},
    { host: process.env.SMTP_HOST as string, port, from: "Casamia <orders@casamia.test>" },
  );

const email = (to: string) => ({
  to,
  channel: "email",
  template: "order-placed",
  content: {
    subject: "Your order 1042 is placed",
    html: "<p>Thank you, Mona</p>",
    text: "Thank you, Mona",
  },
});

describe("the SMTP email provider", () => {
  it("sends the rendered email, its HTML and its text, from EMAIL_FROM", async () => {
    const to = freshAddress("mona");
    const answer = await smtp().send(email(to));
    expect(answer.id).toEqual(expect.any(String));

    const [sent] = await waitForEmails(to);
    expect(sent).toMatchObject({
      Subject: "Your order 1042 is placed",
      From: { Name: "Casamia", Address: "orders@casamia.test" },
      To: [{ Address: to }],
    });
    expect(sent?.HTML).toContain("<p>Thank you, Mona</p>");
    expect(sent?.Text.trim()).toBe("Thank you, Mona");
  });

  it("sends from the notification's own sender when it has one", async () => {
    const to = freshAddress("team");
    await smtp().send({ ...email(to), from: "Casamia shop <shop@casamia.test>" });
    const [sent] = await waitForEmails(to);
    expect(sent?.From).toEqual({ Name: "Casamia shop", Address: "shop@casamia.test" });
  });

  it("signs in when given a user, and throws when the server refuses the email", async () => {
    const to = freshAddress("refused");
    // Nothing listens on port 1: the connection is refused.
    await expect(smtp(1).send(email(to))).rejects.toThrow();
    const signedIn = new SmtpEmailService(
      {},
      {
        host: "127.0.0.1",
        port: 1,
        user: "resend",
        pass: "key",
        from: "Casamia <orders@casamia.test>",
      },
    );
    await expect(signedIn.send(email(to))).rejects.toThrow();
    expect(await emailsTo(to)).toEqual([]);
  });

  it("refuses an email that could not be made, so Medusa keeps it as failure", async () => {
    const to = freshAddress("empty");
    await expect(smtp().send({ to, channel: "email", template: "none" })).rejects.toThrow(
      "Nothing to send: the email could not be made",
    );
    expect(await emailsTo(to)).toEqual([]);
  });
});
