import { CartProvider } from "@/components/store/cart-context";
import { Header } from "@/components/store/header";
import { Footer } from "@/components/store/footer";
import { PopupBanner } from "@/components/store/popup-banner";
import { CampaignTracker } from "@/components/store/campaign-tracker";
import { Analytics } from "@/components/store/analytics";
import { Suspense } from "react";

export default function StoreLayout({ children }: LayoutProps<"/">) {
  return (
    <CartProvider>
      <Header />
      <main className="min-h-[60vh] pt-[54px] md:pt-[82px]">{children}</main>
      <Footer />
      <PopupBanner />
      <Suspense fallback={null}><CampaignTracker /><Analytics /></Suspense>
    </CartProvider>
  );
}
