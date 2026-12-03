import "server-only";
import { appendFileSync } from "node:fs";
import nodemailer from "nodemailer";

type Mail = { to: string; subject: string; text: string; html: string };

/**
 * Sends email through Gmail SMTP (SMTP_USER = the Gmail address, SMTP_PASS = a Google App Password).
 * Without those env vars (local dev) the message is printed to the server console instead.
 */
export async function sendMail(mail: Mail) {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!user || !pass) {
    // End-to-end tests read emails from this file (set only by playwright.config.ts).
    if (process.env.MAIL_OUTBOX_FILE) appendFileSync(process.env.MAIL_OUTBOX_FILE, JSON.stringify(mail) + "\n");
    console.log(`\n[mail] SMTP not configured — would send to ${mail.to}\nSubject: ${mail.subject}\n${mail.text}\n`);
    return;
  }

  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST ?? "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT ?? 465),
    secure: true,
    auth: { user, pass },
  });
  await transport.sendMail({ from: `Formlet <${user}>`, ...mail });
}
