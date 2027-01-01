// Sends Medusa's email notifications through SMTP (research R9): Resend's SMTP on staging and in
// production, Mailpit in development, CI and the deploy tests. The email arrives rendered, in the
// notification's `content` (src/lib/send-email.ts). A refused send throws, so Medusa marks the
// notification `failure` and the retry job sends it again (FR-028); so does one without content,
// which is how an email that could not be made is kept for the job to make again.
import type {
  ProviderSendNotificationDTO,
  ProviderSendNotificationResultsDTO,
} from "@medusajs/framework/types";
import { AbstractNotificationProviderService } from "@medusajs/framework/utils";
import nodemailer, { type Transporter } from "nodemailer";

export interface SmtpOptions {
  host: string;
  port: number;
  user?: string;
  pass?: string;
  /** The sender, e.g. "Casamia <orders@casamia.example>". */
  from: string;
}

/** The connection to the email service, as it is signed in to. */
export const smtpTransport = ({ host, port, user, pass }: SmtpOptions): Transporter =>
  nodemailer.createTransport({
    host,
    port,
    // Port 465 speaks TLS from the start; 587 and Mailpit's 1025 upgrade with STARTTLS.
    secure: port === 465,
    // A service that does not answer is given up on in seconds, not in the library's two minutes.
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    ...(user === undefined ? {} : { auth: { user, pass } }),
  });

export default class SmtpEmailService extends AbstractNotificationProviderService {
  static override identifier = "smtp";

  private readonly transport: Transporter;
  private readonly from: string;

  constructor(_container: unknown, options: SmtpOptions) {
    super();
    this.from = options.from;
    this.transport = smtpTransport(options);
  }

  override async send(
    notification: ProviderSendNotificationDTO,
  ): Promise<ProviderSendNotificationResultsDTO> {
    const content = notification.content;
    if (!content) {
      throw new Error("Nothing to send: the email could not be made");
    }
    const sent = await this.transport.sendMail({
      from: notification.from ?? this.from,
      to: notification.to,
      subject: content.subject,
      html: content.html,
      text: content.text,
    });
    return { id: sent.messageId };
  }
}
