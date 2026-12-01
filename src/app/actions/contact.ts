"use server";

import { z } from "zod";
import { rateLimit } from "@/server/auth/rate-limit";
import { clientMeta } from "@/server/auth/request";
import { EmailError, sendEmail, validEmail } from "@/server/notify/email";
import { esc } from "@/server/notify/email-template";

export type ContactResult = { ok: true } | { ok: false; error: string };

const oneLine = (max: number) => z.string().trim().max(max).transform((s) => s.replace(/[\r\n\t]+/g, " "));
const input = z.object({
  first: oneLine(60).pipe(z.string().min(1, "Enter your first name.")),
  last: oneLine(60).optional().default(""),
  email: z.string().trim().max(254).refine(validEmail, "Enter a valid email address."),
  phone: z.union([z.literal(""), z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a 10-digit Indian mobile number.")]).optional().default(""),
  comment: z.string().trim().min(5, "Please write a short message.").max(3000, "Message is too long (3000 characters max)."),
  website: z.string().optional(), // honeypot: hidden from people, bots fill it in
});

/** The store inbox that receives contact-form messages. */
const inbox = () => [process.env.CONTACT_EMAIL, process.env.EMAIL_ADMIN_TO, process.env.SUPPORT_EMAIL, "ikonixperfumer@gmail.com"].map((s) => s?.trim()).find((s) => validEmail(s))!;

export async function sendContactMessage(raw: unknown): Promise<ContactResult> {
  const p = input.safeParse(raw);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Please check the form and try again." };
  const v = p.data;
  if (v.website) return { ok: true }; // quietly drop bot submissions

  try {
    const { ip } = await clientMeta();
    if (!(await rateLimit(`contact:${ip}`, 5, 3600))) return { ok: false, error: "You've sent several messages already. Please try again later or email us directly." };
  } catch (e) {
    console.error("contact rate limit", e instanceof Error ? e.message : e);
    return { ok: false, error: "Something went wrong. Please try again." };
  }

  const name = `${v.first} ${v.last}`.trim();
  const phone = v.phone ? `+91 ${v.phone}` : "Not given";
  const text = `Name: ${name}\nEmail: ${v.email}\nPhone: ${phone}\n\nMessage:\n${v.comment}\n\nReply to this email to answer ${v.first} directly.`;
  const row = (k: string, val: string) => `<tr><td style="padding:4px 12px 4px 0;color:#8C7367">${k}</td><td style="padding:4px 0">${esc(val)}</td></tr>`;
  const html = `<div style="font-family:Arial,sans-serif;color:#3b312e;font-size:14px;line-height:1.5"><h2 style="font-weight:normal;color:#8C7367">New message from the contact form</h2><table>${row("Name", name)}${row("Email", v.email)}${row("Phone", phone)}</table><p style="margin-top:16px;white-space:pre-wrap;border-left:3px solid #EDE2DD;padding-left:12px">${esc(v.comment)}</p><p style="color:#8C7367;font-size:12px">Reply to this email to answer ${esc(v.first)} directly.</p></div>`;

  try {
    await sendEmail({ to: inbox(), replyTo: v.email, subject: `Ikonix Contact Form: Message from ${name}`, html, text });
    return { ok: true };
  } catch (e) {
    console.error("contact email", e instanceof EmailError ? e.message : e);
    return { ok: false, error: `We couldn't send your message right now. Please email us at ${inbox()}.` };
  }
}
