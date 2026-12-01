"use server";

import { redirect } from "next/navigation";
import { normalizeMobile, safeNext } from "@/lib/phone";
import { clientMeta } from "@/server/auth/request";
import { requestOtp, verifyOtp } from "@/server/auth/otp/service";
import { userForVerifiedMobile } from "@/server/auth/identity";
import { createCustomerSession, destroyCustomerSession, getCustomer, revokeCustomerSessions } from "@/server/auth/customer-session";
import { rateLimit } from "@/server/auth/rate-limit";
import { auditCustomer } from "@/server/customer/audit";
import { hmacSha256Hex, safeEqual } from "@/server/auth/crypto";
import { db } from "@/server/db";
import { User } from "@/server/models";

export type OtpState = { step: "mobile" | "code" | "name"; mobile?: string; error?: string; info?: string; resendAfterSec?: number; mock?: boolean; ticket?: string; isNew?: boolean } | undefined;

// After a verified OTP for an account without a name, the browser holds this short-lived signed ticket instead of a session.
// It proves "this mobile was verified for this user moments ago" and is only good for finishing sign-in with a name.
const TICKET_MS = 10 * 60 * 1000;
function ticketSecret() {
  const s = process.env.SESSION_SECRET || process.env.OTP_PEPPER;
  if (!s) throw new Error("SESSION_SECRET is not set");
  return `name-ticket:${s}`;
}
const signTicket = (userId: string, mobile: string, exp = Date.now() + TICKET_MS) => `${userId}.${exp}.${hmacSha256Hex(ticketSecret(), `${userId}|${mobile}|${exp}`)}`;
function readTicket(ticket: string, mobile: string): string | null {
  const [userId, exp, sig] = ticket.split(".");
  if (!/^[a-f0-9]{24}$/i.test(userId ?? "") || !/^\d+$/.test(exp ?? "") || !sig) return null;
  if (Number(exp) < Date.now()) return null;
  return safeEqual(hmacSha256Hex(ticketSecret(), `${userId}|${mobile}|${exp}`), sig) ? userId : null;
}
const cleanName = (raw: unknown) => String(raw ?? "").replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim();

/** Step 1: send a code. The response is identical for new and existing numbers (no account enumeration). */
export async function sendLoginOtp(_p: OtpState, form: FormData): Promise<OtpState> {
  const mobile = normalizeMobile(String(form.get("mobile") ?? ""));
  if (!mobile) return { step: "mobile", error: "Enter a valid 10-digit Indian mobile number." };
  const { ip, userAgent } = await clientMeta();
  const r = await requestOtp({ destination: mobile, purpose: "LOGIN", ip, userAgent });
  if (!r.ok) return { step: form.get("resend") ? "code" : "mobile", mobile, error: r.error, resendAfterSec: r.retryAfterSec };
  return { step: "code", mobile, resendAfterSec: r.resendAfterSec, mock: r.mock, info: r.test ? "Test number: enter the test code set by the admin. No SMS is sent." : r.mock ? "Development mode: no SMS is sent. Use the mock code." : "We sent a 4-digit code by SMS." };
}

/** Step 2: verify, then create (or find) the account and start a session. */
export async function verifyLoginOtp(_p: OtpState, form: FormData): Promise<OtpState> {
  const mobile = normalizeMobile(String(form.get("mobile") ?? ""));
  const code = String(form.get("code") ?? "").replace(/\s/g, "");
  if (!mobile) return { step: "mobile", error: "Enter your mobile number again." };
  if (!/^\d{4,6}$/.test(code)) return { step: "code", mobile, error: "Enter the 4-digit code." };
  const { ip } = await clientMeta();
  if (!(await rateLimit(`otp-verify-ip:${ip}`, 40, 900))) return { step: "code", mobile, error: "Too many attempts. Try again in a few minutes." };
  const v = await verifyOtp({ destination: mobile, purpose: "LOGIN", code, ip });
  if (!v.ok) return { step: "code", mobile, error: v.error };
  const u = await userForVerifiedMobile(mobile);
  if ("error" in u) return { step: "mobile", error: u.error };
  // New number, or an existing account without a name: ask for it before signing in.
  if (!u.name) return { step: "name", mobile, ticket: signTicket(u.id, mobile), isNew: u.created };
  await createCustomerSession(u.id, "OTP");
  await auditCustomer(u.id, u.created ? "customer.signup.otp" : "customer.login.otp", "User", u.id);
  redirect(safeNext(String(form.get("next") ?? ""), "/account"));
}

/** Step 3 (only when the account has no name yet): save the name, then start the session. */
export async function completeLoginWithName(_p: OtpState, form: FormData): Promise<OtpState> {
  const mobile = normalizeMobile(String(form.get("mobile") ?? ""));
  const ticket = String(form.get("ticket") ?? "");
  const isNew = form.get("isNew") === "1";
  if (!mobile) return { step: "mobile", error: "Enter your mobile number again." };
  const userId = readTicket(ticket, mobile);
  if (!userId) return { step: "mobile", error: "That took too long. Please verify your number again." };
  const name = cleanName(form.get("name"));
  if (name.length < 2) return { step: "name", mobile, ticket, isNew, error: "Enter your name." };
  if (name.length > 80) return { step: "name", mobile, ticket, isNew, error: "Name is too long (80 characters max)." };
  await db();
  // Only while the name is still missing, so a ticket can't be replayed to open more sessions later.
  const r = await User.updateOne({ _id: userId, mobile, status: "ACTIVE", deletedAt: null, $or: [{ name: { $exists: false } }, { name: null }, { name: "" }] }, { $set: { name } });
  if (!r.matchedCount) return { step: "mobile", error: "Please verify your number again to sign in." };
  await createCustomerSession(userId, "OTP");
  await auditCustomer(userId, isNew ? "customer.signup.otp" : "customer.login.otp", "User", userId);
  redirect(safeNext(String(form.get("next") ?? ""), "/account"));
}

export async function logoutAction(): Promise<void> {
  const c = await getCustomer();
  await destroyCustomerSession();
  if (c) await auditCustomer(c.id, "customer.logout", "Session", c.sessionId);
  redirect("/");
}

export async function logoutOtherDevices(): Promise<{ ok: boolean }> {
  const c = await getCustomer();
  if (!c) return { ok: false };
  await revokeCustomerSessions(c.id, c.sessionId);
  await auditCustomer(c.id, "customer.logout.others", "User", c.id);
  return { ok: true };
}
