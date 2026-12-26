import { Navbar } from '@/components/Navbar';
import { PricingSection } from '@/components/PricingSection';
import { SiteFooter } from '@/components/SiteFooter';

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-[#f6f4ee] text-[#1b1d1a]">
      <Navbar />
      <PricingSection />
      <SiteFooter />
    </div>
  );
}
