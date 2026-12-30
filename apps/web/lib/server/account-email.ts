import nodemailer from "nodemailer";
import { adminAuth } from "@/lib/firebase/firebase-admin";

/** Server only: uses the mail account's password. Never import it from a client component. */

export const ACCOUNT_EMAIL_KINDS = ["reset", "welcome"] as const;
export type AccountEmailKind = (typeof ACCOUNT_EMAIL_KINDS)[number];

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

const EMAILS: Record<
  AccountEmailKind,
  { subject: string; html: (link: string) => string }
> = {
  reset: {
    subject: "Password Reset Request",
    html: (link) => `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e1e1e1; border-radius: 8px;">
          <h2 style="color: #333;">Password Reset Request</h2>
          <p>We received a request to reset your password for Stuttgart App. You can set a new password by clicking the button below:</p>
          <div style="margin: 30px 0; text-align: center;">
            <a href="${escapeHtml(link)}" style="background-color: #000; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;">Reset Password</a>
          </div>
          <p style="color: #666; font-size: 14px;">If you did not request a password reset, you can safely ignore this email. This link will expire shortly for your security.</p>
          <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
          <p style="color: #999; font-size: 12px;">Stuttgart App Team</p>
        </div>
      `,
  },
  welcome: {
    subject: "Welcome to Stuttgart",
    html: (link) => `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e1e1e1; border-radius: 8px;">
          <h2 style="color: #333;">Welcome to Stuttgart</h2>
          <p>Your account has been successfully created. To get started, please set your password using the secure link below:</p>
          <div style="margin: 30px 0; text-align: center;">
            <a href="${escapeHtml(link)}" style="background-color: #000; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;">Set My Password</a>
          </div>
          <p style="color: #666; font-size: 14px;">This link will expire for your security. If you didn't expect this invitation, you can safely ignore this email.</p>
          <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
          <p style="color: #999; font-size: 12px;">Stuttgart App Team</p>
        </div>
      `,
  },
};

/** Emails a link to set a password. Throws when the link can't be made or sent. */
export async function sendAccountEmail(email: string, kind: AccountEmailKind) {
  const link = await adminAuth.generatePasswordResetLink(email);
  const { subject, html } = EMAILS[kind];
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === "true", // true for 465, false for other ports
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
  await transporter.sendMail({
    from: process.env.SMTP_FROM || '"Stuttgart App" <no-reply@stuttgart.com>',
    to: email,
    subject,
    html: html(link),
  });
}
