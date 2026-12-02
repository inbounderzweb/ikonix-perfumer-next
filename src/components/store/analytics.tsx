"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { OPEN_SETTINGS_EVENT, applyConsent, consentSnapshot, initTracking, pageView, parseConsent, saveConsent, subscribeConsent, type Consent } from "@/lib/analytics/tracking";

const btn = "rounded-full px-5 py-2 font-fancy text-sm transition";

/**
 * Starts GTM / GA4 / Meta Pixel according to the visitor's saved choice, asks for it on the first visit, and sends a
 * page view on every route change (the App Router changes pages without a full reload, so tags can't see it on their own).
 */
export function Analytics() {
  const pathname = usePathname();
  const sp = useSearchParams();
  // null on the server and during hydration, so the banner never causes a hydration mismatch.
  const raw = useSyncExternalStore(subscribeConsent, consentSnapshot, () => null);
  const ready = raw !== null;
  const saved = useMemo(() => parseConsent(raw), [raw]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [custom, setCustom] = useState(false);
  const [choice, setChoice] = useState<Consent>({ analytics: true, advertising: true });
  const lastUrl = useRef<string>("");
  const ask = ready && (!saved || settingsOpen);

  // Apply the saved choice (loads GTM/GA4/Meta when allowed).
  useEffect(() => { initTracking(); if (saved) applyConsent(saved); }, [saved]);

  // "Cookie settings" in the footer reopens the choices, pre-filled with the current ones.
  useEffect(() => {
    const open = () => { const cur = parseConsent(consentSnapshot()); if (cur) setChoice(cur); setCustom(true); setSettingsOpen(true); };
    window.addEventListener(OPEN_SETTINGS_EVENT, open);
    return () => window.removeEventListener(OPEN_SETTINGS_EVENT, open);
  }, []);

  // Page views: one per distinct URL, once a choice exists.
  useEffect(() => {
    if (!saved) return;
    const url = window.location.href;
    if (url === lastUrl.current) return;
    const referrer = lastUrl.current || document.referrer;
    lastUrl.current = url;
    const t = setTimeout(() => pageView(url, referrer), 0); // let the new page set its <title> first
    return () => clearTimeout(t);
  }, [pathname, sp, saved]);

  const decide = (c: Consent) => {
    saveConsent(c); setChoice(c); setSettingsOpen(false); setCustom(false);
  };

  if (!ask) return null;
  return (
    <div role="dialog" aria-modal="false" aria-labelledby="cookie-title" className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-3xl rounded-2xl border border-[#e7dbd3] bg-[#fbf7f4] p-4 text-[#3f342c] shadow-lg md:p-5">
      <p id="cookie-title" className="font-heading text-lg text-[#53443D]">Your privacy</p>
      <p className="mt-1 font-fancy text-sm">
        We use cookies to understand how our site is used (Google Analytics) and to measure and personalise our ads (Meta). Essential cookies for your cart, sign-in and checkout are always on. You can change this any time from “Cookie settings” at the bottom of the page.
      </p>
      {custom && (
        <div className="mt-3 space-y-2 font-fancy text-sm">
          <label className="flex items-start gap-2"><input type="checkbox" checked disabled className="mt-1" /> <span><b>Essential</b> — cart, sign-in, checkout and security. Always on.</span></label>
          <label className="flex items-start gap-2"><input type="checkbox" checked={choice.analytics} onChange={(e) => setChoice({ analytics: e.target.checked, advertising: e.target.checked && choice.advertising })} className="mt-1" /> <span><b>Analytics</b> — Google Analytics / Tag Manager: pages visited and how the site is used.</span></label>
          <label className="flex items-start gap-2"><input type="checkbox" checked={choice.advertising} disabled={!choice.analytics} onChange={(e) => setChoice({ ...choice, advertising: e.target.checked })} className="mt-1" /> <span><b>Advertising</b> — Meta Pixel and Google ads measurement (needs Analytics).</span></label>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => decide({ analytics: true, advertising: true })} className={`${btn} bg-[#b49d91] text-[#3f342c] hover:bg-[#a38c80]`}>Accept all</button>
        <button type="button" onClick={() => decide({ analytics: false, advertising: false })} className={`${btn} border border-[#b49d91] bg-white hover:bg-[#f4ece6]`}>Only essential</button>
        {custom
          ? <button type="button" onClick={() => decide(choice)} className={`${btn} border border-[#b49d91] bg-white hover:bg-[#f4ece6]`}>Save my choices</button>
          : <button type="button" onClick={() => setCustom(true)} className={`${btn} text-[#8C7367] underline`}>Customise</button>}
        <Link href="/contact" className={`${btn} text-[#8C7367] underline`}>Questions?</Link>
      </div>
    </div>
  );
}

/** Footer link that reopens the cookie choices. */
export function CookieSettingsLink({ className }: { className?: string }) {
  return <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN_SETTINGS_EVENT))}>Cookie settings</button>;
}
