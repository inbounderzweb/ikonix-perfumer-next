import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, STORE_ADDRESS, STORE_EMAIL, type LegalSection } from "@/components/store/legal-page";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description: "The terms that apply when you browse ikonixperfumer.com and buy fragrances from Ikonix Perfumer.",
  alternates: { canonical: "/terms-and-conditions" },
};

const mail = <a href={`mailto:${STORE_EMAIL}`}>{STORE_EMAIL}</a>;

const SECTIONS: LegalSection[] = [
  {
    id: "about", title: "About these terms",
    body: (<>
      <p>This website is operated by <strong>Ikonix Perfumer</strong>, Bengaluru, Karnataka, India (&ldquo;Ikonix&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;). These Terms &amp; Conditions apply to your use of the website and to every order you place on it.</p>
      <p>By using the website or placing an order, you agree to these terms and to our <Link href="/privacy-policy">Privacy Policy</Link>. If you do not agree, please do not use the website.</p>
      <p>We may update these terms from time to time. The version shown on this page when you place an order applies to that order.</p>
    </>),
  },
  {
    id: "account", title: "Your account",
    body: (<>
      <p>You sign in with your mobile number and a one-time password (OTP). You must be at least 18 years old, or use the website under the supervision of a parent or guardian.</p>
      <ul>
        <li>Please give accurate details (name, mobile number, email and delivery address) and keep them up to date.</li>
        <li>You are responsible for activity on your account. Never share your OTP with anyone. Ikonix staff will never ask for it.</li>
        <li>We may suspend or close an account that is used fraudulently, abusively or against these terms.</li>
        <li>You can request deletion of your account at any time from your account settings.</li>
      </ul>
    </>),
  },
  {
    id: "products", title: "Products and descriptions",
    body: (<>
      <p>Our fragrances are crafted by Ikonix perfumers. Some products are inspired by the character of well-known fragrances. Any brand names mentioned are used only to describe a scent profile; Ikonix is not affiliated with, endorsed by or connected to those brands, and our products are not the original branded perfumes.</p>
      <ul>
        <li>We try to describe every product accurately, but how a fragrance smells and lasts depends on skin type, climate and how it is applied.</li>
        <li>Product photos are for illustration. Bottle, packaging and colour may vary slightly.</li>
        <li>Perfumes are for external use only. Do a patch test before first use, avoid contact with eyes and broken skin, and stop use if irritation occurs. Keep away from children, heat and open flame.</li>
      </ul>
    </>),
  },
  {
    id: "pricing", title: "Prices and payment",
    body: (<>
      <ul>
        <li>All prices are in Indian Rupees (INR) and include applicable taxes unless stated otherwise. Shipping charges, if any, are shown at checkout before you pay.</li>
        <li>Payments are processed securely by <strong>Razorpay</strong> using UPI, cards, net banking or wallets. We do not see or store your full card details.</li>
        <li>We currently accept prepaid orders only. Cash on delivery is not available.</li>
        <li>Prices and offers can change without notice. If a product is listed at an obviously wrong price because of an error, we may cancel the order and refund you in full.</li>
        <li>Discount codes and offers follow their own conditions, cannot be exchanged for cash, and usually cannot be combined unless stated.</li>
      </ul>
    </>),
  },
  {
    id: "orders", title: "Orders and confirmation",
    body: (<>
      <p>Your order is confirmed once payment succeeds and you receive an order confirmation. We may decline or cancel an order, with a full refund, if a product is out of stock, the delivery address cannot be served, payment is flagged as suspicious, or there is a pricing error.</p>
      <p>If money was deducted but your order was not confirmed, the payment is normally reversed automatically by your bank or Razorpay within 5–7 working days. Contact us at {mail} if it is not.</p>
    </>),
  },
  {
    id: "shipping", title: "Shipping and delivery",
    body: (<>
      <ul>
        <li>We deliver to serviceable PIN codes in India. Availability is checked at checkout.</li>
        <li>Orders are usually packed and dispatched within 1–3 working days. Delivery times after dispatch depend on the courier (including India Post) and your location.</li>
        <li>Once shipped, you will receive tracking details by email or SMS, and you can see the status in <Link href="/account">My Account</Link>.</li>
        <li>Delivery dates are estimates. Delays caused by couriers, weather, holidays or other events outside our control are not our responsibility, but we will help you follow up.</li>
        <li>Please make sure someone is available to receive the parcel. If a parcel is returned to us because the address was wrong or delivery failed repeatedly, re-shipping charges may apply.</li>
      </ul>
    </>),
  },
  {
    id: "cancellation", title: "Cancellations",
    body: (<>
      <p>You can ask to cancel an order <strong>before it is dispatched</strong> by emailing {mail} with your order number. Once an order has been shipped it cannot be cancelled.</p>
      <p>For an approved cancellation, the full amount is refunded to your original payment method.</p>
    </>),
  },
  {
    id: "returns", title: "Returns, replacements and refunds",
    body: (<>
      <p>For hygiene reasons, perfumes that have been opened or used cannot be returned or exchanged, and we cannot accept returns because you did not like a fragrance.</p>
      <p>We will replace or refund your order if:</p>
      <ul>
        <li>the product arrived damaged, leaking or broken;</li>
        <li>you received the wrong product or size; or</li>
        <li>an item is missing from your order.</li>
      </ul>
      <p>Please email {mail} <strong>within 48 hours of delivery</strong> with your order number and clear photos or, ideally, an unboxing video showing the issue. Keep the product and its packaging until the claim is resolved.</p>
      <p>Approved refunds are made to the original payment method and normally reach you within <strong>5–7 working days</strong>, depending on your bank. Shipping charges are refunded where the problem was our mistake.</p>
    </>),
  },
  {
    id: "ip", title: "Website content",
    body: (<p>All content on this website, including the Ikonix name, logo, text, photos and design, belongs to Ikonix Perfumer or its licensors. You may not copy, reproduce or use it commercially without our written permission.</p>),
  },
  {
    id: "use", title: "Acceptable use",
    body: (<>
      <p>When using the website you must not:</p>
      <ul>
        <li>break any law or use the website for fraud;</li>
        <li>try to access other people&apos;s accounts, or interfere with the website&apos;s security or operation;</li>
        <li>use bots or scrapers to collect content or place orders; or</li>
        <li>post false, abusive or offensive content in reviews or messages.</li>
      </ul>
    </>),
  },
  {
    id: "liability", title: "Limitation of liability",
    body: (<>
      <p>To the extent the law allows, our total liability for any order is limited to the amount you paid for that order. We are not liable for indirect or consequential losses, or for allergic reactions where the product was used against the safety guidance above.</p>
      <p>Nothing in these terms limits your rights under the Consumer Protection Act, 2019 or any other law that cannot be excluded.</p>
    </>),
  },
  {
    id: "law", title: "Governing law",
    body: (<p>These terms are governed by the laws of India. Any dispute will be subject to the exclusive jurisdiction of the courts in Bengaluru, Karnataka. We encourage you to contact us first so we can try to resolve the issue quickly.</p>),
  },
  {
    id: "contact", title: "Contact and grievances",
    body: (<>
      <p>For questions, complaints or grievances about an order or these terms, contact us:</p>
      <ul>
        <li>Email: {mail}</li>
        <li>Contact form: <Link href="/contact">ikonixperfumer.com/contact</Link></li>
        <li>Address: Ikonix Perfumer, {STORE_ADDRESS}</li>
      </ul>
      <p>We aim to acknowledge complaints within 48 hours and resolve them within 30 days.</p>
    </>),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms & Conditions"
      updated="10 December 2026"
      intro={<p className="!mt-0">Please read these terms before placing an order. They explain how ordering, payment, delivery, cancellations and returns work at Ikonix Perfumer.</p>}
      sections={SECTIONS}
    />
  );
}
