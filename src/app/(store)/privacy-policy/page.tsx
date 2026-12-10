import type { Metadata } from "next";
import Link from "next/link";
import { CookieSettingsLink } from "@/components/store/analytics";
import { LegalPage, STORE_ADDRESS, STORE_EMAIL, type LegalSection } from "@/components/store/legal-page";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Ikonix Perfumer collects, uses and protects your personal information.",
  alternates: { canonical: "/privacy-policy" },
};

const mail = <a href={`mailto:${STORE_EMAIL}`}>{STORE_EMAIL}</a>;

const SECTIONS: LegalSection[] = [
  {
    id: "collect", title: "Information we collect",
    body: (<>
      <p><strong>Information you give us</strong></p>
      <ul>
        <li>Account details: your name, mobile number and, if you add it, your email address.</li>
        <li>Delivery details: addresses, PIN code and an optional GSTIN for invoices.</li>
        <li>Order details: the products you buy, your wishlist and cart, and any messages you send us through the contact form or email.</li>
      </ul>
      <p><strong>Information collected automatically</strong></p>
      <ul>
        <li>Technical data such as IP address, browser and device type, used to keep the website secure and prevent abuse.</li>
        <li>How you arrived at the site, for example the campaign or advert you clicked (UTM parameters), so we can understand which marketing works.</li>
        <li>With your consent, analytics and advertising cookies (see section 5).</li>
      </ul>
      <p><strong>Payment information</strong> is entered directly with our payment partner Razorpay. We receive only the payment status, method (such as UPI or card) and a reference number. We never see or store your full card number, CVV or UPI PIN.</p>
    </>),
  },
  {
    id: "use", title: "How we use your information",
    body: (<ul>
      <li>To create and secure your account, including sending one-time passwords (OTPs).</li>
      <li>To process payments, pack, ship and deliver your orders, and send invoices.</li>
      <li>To send order updates by email or SMS, such as confirmation, dispatch and delivery.</li>
      <li>To answer your questions and handle cancellations, replacements and refunds.</li>
      <li>To prevent fraud, misuse and security incidents.</li>
      <li>To improve our website, products and marketing, using analytics where you have agreed to it.</li>
      <li>To meet legal, tax and accounting obligations.</li>
    </ul>),
  },
  {
    id: "share", title: "Who we share it with",
    body: (<>
      <p>We do <strong>not</strong> sell your personal information. We share only what is needed with trusted service providers who work for us:</p>
      <ul>
        <li><strong>Razorpay</strong>: payment processing.</li>
        <li><strong>Courier partners, including India Post</strong>: your name, address and phone number for delivery.</li>
        <li><strong>SMS and email providers (including Google)</strong>: to send OTPs and order updates.</li>
        <li><strong>Hosting and database providers</strong>: to run the website and store data securely.</li>
        <li><strong>Google Analytics, Google Tag Manager and Meta (Facebook)</strong>: only if you accept analytics or marketing cookies.</li>
      </ul>
      <p>We may also disclose information when required by law, a court order or a government authority, or to protect our rights and customers from fraud.</p>
    </>),
  },
  {
    id: "retention", title: "How long we keep it",
    body: (<>
      <p>We keep your account information while your account is active. Order and invoice records are kept for as long as Indian tax and accounting laws require (generally up to 8 years). Campaign visit data that is not linked to an account is deleted automatically after a limited period.</p>
      <p>When you delete your account, we remove or anonymise your personal information, except records we must keep by law.</p>
    </>),
  },
  {
    id: "cookies", title: "Cookies and tracking",
    body: (<>
      <p>We use a few <strong>essential cookies</strong> that the website needs to work, such as keeping you signed in, remembering your cart and protecting forms. These are always on.</p>
      <p>With your permission, we also use:</p>
      <ul>
        <li><strong>Analytics cookies</strong> (Google Analytics) to understand how visitors use the site; and</li>
        <li><strong>Marketing cookies</strong> (Google and Meta Pixel) to measure our adverts and show relevant offers.</li>
      </ul>
      <p>You choose which of these to allow when you first visit, and you can change your choice at any time: <CookieSettingsLink className="underline" />.</p>
    </>),
  },
  {
    id: "security", title: "How we protect it",
    body: (<p>Data is sent over encrypted HTTPS connections and stored with access limited to authorised staff. Sign-in uses one-time passwords, so there is no password to steal. No system is completely secure, so please keep your phone and OTPs private and tell us straight away if you notice anything suspicious.</p>),
  },
  {
    id: "rights", title: "Your rights and choices",
    body: (<>
      <p>Under India&apos;s Digital Personal Data Protection Act, 2023 and other applicable laws, you can:</p>
      <ul>
        <li>see and update your profile and addresses in <Link href="/account">My Account</Link>;</li>
        <li>ask for a copy of the personal data we hold about you;</li>
        <li>ask us to correct or delete your data (you can also delete your account from your account settings);</li>
        <li>withdraw consent for analytics and marketing cookies at any time; and</li>
        <li>opt out of promotional messages using the unsubscribe link, or by contacting us. Order and security messages will still be sent.</li>
      </ul>
      <p>To make a request, email {mail}. We may need to verify your identity first.</p>
    </>),
  },
  {
    id: "children", title: "Children",
    body: (<p>Our website is not intended for children under 18, and we do not knowingly collect their personal data. If you believe a child has given us information, contact us and we will delete it.</p>),
  },
  {
    id: "changes", title: "Changes to this policy",
    body: (<p>We may update this policy when our services or the law change. The &ldquo;Last updated&rdquo; date at the top shows the latest version. For significant changes, we will let you know on the website or by email.</p>),
  },
  {
    id: "contact", title: "Contact and grievance officer",
    body: (<>
      <p>If you have questions or concerns about your privacy, contact our grievance officer:</p>
      <ul>
        <li>Email: {mail}</li>
        <li>Address: Ikonix Perfumer, {STORE_ADDRESS}</li>
      </ul>
      <p>We will respond within 30 days. See also our <Link href="/terms-and-conditions">Terms &amp; Conditions</Link>.</p>
    </>),
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="10 December 2026"
      intro={<p className="!mt-0">Your privacy matters to us. This policy explains what personal information Ikonix Perfumer collects when you use ikonixperfumer.com, why we collect it, who we share it with, and the choices you have.</p>}
      sections={SECTIONS}
    />
  );
}
