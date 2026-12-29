import nodemailer from "nodemailer";
import { getGmailSmtpConfig } from "@/lib/email-otp";

/** Sends a 6-digit email verification OTP via Gmail SMTP using a Google App Password. */
export async function sendVerificationOtpEmail(params: {
  to: string;
  code: string;
  name?: string;
}): Promise<void> {
  const config = getGmailSmtpConfig();
  if (!config) {
    throw new Error(
      "Gmail SMTP is not configured. Set GMAIL_USER and GMAIL_APP_PASSWORD."
    );
  }

  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
      user: config.user,
      pass: config.pass,
    },
  });

  const greeting = params.name?.trim() ? `Hi ${params.name.trim()},` : "Hi,";
  const text = [
    greeting,
    "",
    `Your ChoicePilot verification code is: ${params.code}`,
    "",
    "This code expires in 10 minutes. Enter it on ChoicePilot to verify your email and enable both password and Google sign-in.",
    "",
    "If you did not request this code, you can safely ignore this email.",
  ].join("\n");

  const safeGreeting = greeting
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #111827; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px; background: #ffffff;">
      <p style="font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #6b7280; margin: 0 0 12px;">CHOICEPILOT</p>
      <h2 style="font-size: 20px; font-weight: 600; margin: 0 0 16px;">Verify your email address</h2>
      <p style="font-size: 14px; line-height: 1.5; margin: 0 0 16px;">${safeGreeting}</p>
      <p style="font-size: 14px; line-height: 1.5; margin: 0 0 20px;">Use the verification code below on ChoicePilot:</p>
      <div style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 32px; font-weight: 700; letter-spacing: 0.25em; text-align: center; padding: 16px; border-radius: 10px; background: #f7f4ee; border: 1px solid #d6d3d1; color: #111827; margin-bottom: 20px;">
        ${params.code}
      </div>
      <p style="font-size: 13px; line-height: 1.5; color: #4b5563; margin: 0 0 12px;">
        This code expires in <strong>10 minutes</strong>. Once verified, you can sign in with either your password or Google.
      </p>
      <p style="font-size: 12px; color: #6b7280; margin: 0;">If you did not request this email, you can safely ignore it.</p>
    </div>
  `.trim();

  await transporter.sendMail({
    from: config.from,
    to: params.to,
    subject: `${params.code} is your ChoicePilot verification code`,
    text,
    html,
  });
}
