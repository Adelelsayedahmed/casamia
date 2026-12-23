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

export default class SmtpEmailService extends AbstractNotificationProviderService {
  static override identifier = "smtp";

  private readonly transport: Transporter;
  private readonly from: string;

  constructor(_container: unknown, options: SmtpOptions) {
    super();
    this.from = options.from;
    this.transport = nodemailer.createTransport({
      host: options.host,
      port: options.port,
      // Port 465 speaks TLS from the start; 587 and Mailpit's 1025 upgrade with STARTTLS.
      secure: options.port === 465,
      ...(options.user === undefined ? {} : { auth: { user: options.user, pass: options.pass } }),
    });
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
