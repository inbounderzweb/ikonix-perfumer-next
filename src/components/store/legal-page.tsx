import type { ReactNode } from "react";
import { Breadcrumb } from "@/components/store/breadcrumb";

export type LegalSection = { id: string; title: string; body: ReactNode };

/** Shared layout for the policy pages (Terms & Conditions, Privacy Policy). */
export function LegalPage({ title, updated, intro, sections }: { title: string; updated: string; intro: ReactNode; sections: LegalSection[] }) {
  return (
    <section className="mx-auto w-[90%] pb-20 text-[#3b312e] lg:w-[80%]">
      <Breadcrumb className="mt-[8px] pt-4" items={[{ label: "Home", href: "/" }, { label: title }]} />
      <h1 className="pt-0 pb-2 text-center font-heading text-[32px] font-normal text-[#8C7367] md:text-[36px]">{title}</h1>
      <p className="mb-8 text-center font-fancy text-sm text-[#8C7367]">Last updated: {updated}</p>
      <div className="grid gap-8 lg:grid-cols-[240px_1fr] lg:gap-12">
        <nav aria-label="On this page" className="hidden lg:block">
          <ol className="sticky top-28 space-y-2 rounded-2xl bg-[#EDE2DD] p-5 font-fancy text-sm text-[#53443D]">
            {sections.map((s, i) => (
              <li key={s.id}><a href={`#${s.id}`} className="hover:text-[#8C7367] hover:underline">{i + 1}. {s.title}</a></li>
            ))}
          </ol>
        </nav>
        <article className="legal-copy font-fancy text-[15px] leading-relaxed text-[#53443D] [&_a]:text-[#8C7367] [&_a]:underline [&_li]:mt-1.5 [&_p]:mt-3 [&_strong]:text-[#3b312e] [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-6">
          <div className="rounded-2xl bg-[#f5ece8] p-5 md:p-6">{intro}</div>
          {sections.map((s, i) => (
            <section key={s.id} id={s.id} className="mt-10 scroll-mt-28">
              <h2 className="font-heading text-xl text-[#8C7367] md:text-2xl">{i + 1}. {s.title}</h2>
              {s.body}
            </section>
          ))}
        </article>
      </div>
    </section>
  );
}

export const STORE_EMAIL = "ikonixperfumer@gmail.com";
export const STORE_ADDRESS = "74, Kamaraj Rd, Tasker Town, Sampangi Rama Nagar, Bengaluru, Karnataka 560042";
