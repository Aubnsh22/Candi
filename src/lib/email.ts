/**
 * Email sending via Nodemailer (SMTP).
 * Gracefully no-ops (logs) when SMTP is not configured so the pipeline
 * never crashes in environments without mail credentials.
 */
import nodemailer, { type Transporter } from "nodemailer";
import { logger } from "./logger";

let transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASSWORD;
  if (!host || !user || !pass) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: { user, pass },
    });
  }
  return transporter;
}

export function isEmailEnabled(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
}

export interface SendEmailArgs {
  to: string;
  subject: string;
  text: string;
  html?: string;
  attachments?: { filename: string; path?: string; content?: Buffer }[];
  replyTo?: string;
}

export interface SendResult {
  sent: boolean;
  messageId?: string;
  error?: string;
  skipped?: boolean;
}

export async function sendEmail(args: SendEmailArgs): Promise<SendResult> {
  const tx = getTransporter();
  const from = process.env.EMAIL_FROM || process.env.SMTP_USER || "candi@localhost";

  if (!tx) {
    logger.warn("Email skipped (SMTP not configured)", {
      to: args.to,
      subject: args.subject,
    });
    return { sent: false, skipped: true };
  }

  try {
    const info = await tx.sendMail({
      from,
      to: args.to,
      replyTo: args.replyTo,
      subject: args.subject,
      text: args.text,
      html: args.html ?? textToHtml(args.text),
      attachments: args.attachments,
    });
    logger.info("Email sent", { to: args.to, messageId: info.messageId });
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    logger.error("Email send failed", { to: args.to, err: String(err) });
    return { sent: false, error: String(err) };
  }
}

function textToHtml(text: string): string {
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#1f2937;white-space:pre-wrap">${escapeHtml(
    text,
  )}</div>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
