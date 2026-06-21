// Sends mail via SMTP when configured; otherwise logs and no-ops so the app
// works without SMTP in local/dev.
import nodemailer from 'nodemailer';
import { config, isSmtpEnabled } from '../config.js';

let transporter: nodemailer.Transporter | null = null;

function getTransporter() {
  if (!isSmtpEnabled) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
    });
  }
  return transporter;
}

export async function notifyShop(subject: string, text: string) {
  const t = getTransporter();
  if (!t) {
    console.log(`[email:skipped] ${subject}\n${text}`);
    return;
  }
  try {
    await t.sendMail({ from: config.smtp.from, to: config.smtp.shopEmail, subject, text });
  } catch (e) {
    console.warn('Failed to send shop notification email', e);
  }
}
