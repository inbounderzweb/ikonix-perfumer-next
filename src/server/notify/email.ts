import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import MailComposer from "nodemailer/lib/mail-composer";

/**
 * Two transports. SMTP is used whenever SMTP_HOST, SMTP_USER and SMTP_PASSWORD are set (Gmail: smtp.gmail.com:587 with an App Password).
 * SMTP env: SMTP_HOST, SMTP_PORT (587), SMTP_SECURE ("true" for port 465), SMTP_USER, SMTP_PASSWORD, optional SMTP_FROM (defaults to EMAIL_FROM_ADDRESS, then SMTP_USER).
 * Otherwise falls back to the Gmail API sender (OAuth 2.0, refresh-token based). No Gmail password / App Password anywhere.
 * Env: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GMAIL_REFRESH_TOKEN or GOOGLE_REFRESH_TOKEN (scope gmail.send), GMAIL_SENDER or EMAIL_FROM_ADDRESS (the authorised mailbox).
 * Optional: EMAIL_FROM_NAME, EMAIL_REPLY_TO. Get the refresh token once with `npm run gmail:auth`.
 */
// Also accepts the names already used in .env (GOOGLE_REFRESH_TOKEN, EMAIL_FROM_ADDRESS).
const refreshToken = () => (process.env.GMAIL_REFRESH_TOKEN || process.env.GOOGLE_REFRESH_TOKEN)?.trim();
const senderAddress = () => (process.env.GMAIL_SENDER || process.env.EMAIL_FROM_ADDRESS)?.trim();
const smtpConfigured = () => !!(process.env.SMTP_HOST?.trim() && process.env.SMTP_USER?.trim() && process.env.SMTP_PASSWORD?.trim());
const gmailApiConfigured = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && refreshToken() && senderAddress());
export const emailConfigured = () => process.env.EMAIL_ENABLED?.trim().toLowerCase() !== "false" && (smtpConfigured() || gmailApiConfigured());

export class EmailError extends Error { constructor(message: string, readonly temporary: boolean) { super(message); } }

/** One address, no control characters, no header-injection tricks, sane length. */
export const validEmail = (s: unknown): s is string => typeof s === "string" && s.length <= 254 && /^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[A-Za-z]{2,}$/.test(s);

let cached: { token: string; exp: number } | null = null;
async function accessToken(): Promise<string> {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  let res: Response;
  try {
    res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, cache: "no-store", signal: AbortSignal.timeout(10_000),
      body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, refresh_token: refreshToken()!, grant_type: "refresh_token" }),
    });
  } catch { throw new EmailError("Could not reach Google to renew the access token", true); }
  const j = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: string };
  if (!res.ok || !j.access_token) throw new EmailError(`Google rejected the token refresh (${j.error ?? res.status}). Re-run npm run gmail:auth if the refresh token was revoked.`, res.status >= 500 || res.status === 429);
  cached = { token: j.access_token, exp: Date.now() + (j.expires_in ?? 3000) * 1000 };
  return cached.token;
}

const raw = (m: ConstructorParameters<typeof MailComposer>[0]) => new Promise<Buffer>((resolve, reject) => new MailComposer(m).compile().build((e, b) => (e ? reject(e) : resolve(b))));

export type MailInput = { to: string; replyTo?: string; subject: string; html: string; text: string; attachments?: { filename: string; content: Uint8Array; contentType: string }[] };

function message(m: MailInput, sender: string) {
  return {
    from: process.env.EMAIL_FROM_NAME ? { name: process.env.EMAIL_FROM_NAME.replace(/[\r\n"<>]/g, "").trim(), address: sender } : sender,
    replyTo: m.replyTo && validEmail(m.replyTo) ? m.replyTo : process.env.EMAIL_REPLY_TO && validEmail(process.env.EMAIL_REPLY_TO) ? process.env.EMAIL_REPLY_TO : undefined,
    to: m.to, subject: m.subject.replace(/[\r\n]+/g, " "), html: m.html, text: m.text,
    attachments: m.attachments?.map((a) => ({ filename: a.filename, content: Buffer.from(a.content), contentType: a.contentType })),
  };
}

// ── SMTP ──
let transport: Transporter | null = null;
function smtp() {
  if (transport) return transport;
  const port = Number(process.env.SMTP_PORT) || 587;
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE.trim().toLowerCase() === "true" : port === 465;
  transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST!.trim(), port, secure, requireTLS: !secure,
    auth: { user: process.env.SMTP_USER!.trim(), pass: process.env.SMTP_PASSWORD!.trim().replace(/\s+/g, "") }, // Google shows App Passwords with spaces
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
  });
  return transport;
}

async function onceSmtp(m: MailInput): Promise<string | undefined> {
  // The From address must be a full email; SMTP_USER is sometimes just the mailbox name ("ikonixperfumer").
  const sender = [process.env.SMTP_FROM, process.env.EMAIL_FROM_ADDRESS, process.env.GMAIL_SENDER, process.env.SMTP_USER].map((v) => v?.trim()).find((v) => validEmail(v));
  if (!sender) throw new EmailError("No valid sender address. Set SMTP_FROM (or EMAIL_FROM_ADDRESS) to a full email such as ikonixperfumer@gmail.com.", false);
  try {
    const info = await smtp().sendMail(message(m, sender));
    return info.messageId;
  } catch (e) {
    const err = e as { code?: string; responseCode?: number; message?: string };
    if (err.code === "EAUTH" || err.responseCode === 535 || err.responseCode === 534) throw new EmailError("SMTP login failed. Check SMTP_USER and SMTP_PASSWORD (for Gmail use a 16-character App Password).", false);
    const temporary = !err.responseCode || err.responseCode < 500 || ["ECONNECTION", "ETIMEDOUT", "ESOCKET", "EDNS"].includes(err.code ?? "");
    if (temporary) transport = null; // rebuild the connection on the next attempt
    throw new EmailError(`SMTP ${err.responseCode ?? err.code ?? "error"}: ${err.message ?? "send failed"}`.slice(0, 300), temporary);
  }
}

// ── Gmail API ──
async function onceGmailApi(m: MailInput): Promise<string | undefined> {
  const msg = await raw(message(m, senderAddress()!));
  let res: Response;
  try {
    res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(15_000),
      headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" }, body: JSON.stringify({ raw: msg.toString("base64url") }),
    });
  } catch (e) { if (e instanceof EmailError) throw e; throw new EmailError("Gmail API did not respond in time", true); }
  const j = (await res.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
  if (res.status === 401) cached = null;
  if (!res.ok) throw new EmailError(`Gmail API ${res.status}: ${j.error?.message ?? "request failed"}`.slice(0, 300), res.status === 401 || res.status === 429 || res.status >= 500);
  return j.id;
}

/** Retries temporary failures (network, 429, 5xx, expired token) up to 3 times. "Sent" here means the mail server ACCEPTED it, not that it was delivered. */
export async function sendEmail(m: MailInput): Promise<{ messageId?: string; attempts: number }> {
  if (!emailConfigured()) throw new EmailError("Email is not configured (set SMTP_HOST, SMTP_USER, SMTP_PASSWORD, or the Gmail OAuth variables)", false);
  if (!validEmail(m.to)) throw new EmailError("Invalid recipient address", false);
  let last: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try { return { messageId: await (smtpConfigured() ? onceSmtp(m) : onceGmailApi(m)), attempts: attempt }; }
    catch (e) { last = e; if (!(e instanceof EmailError) || !e.temporary || attempt === 3) break; await new Promise((r) => setTimeout(r, attempt * 1000)); }
  }
  throw last;
}
