import { Navbar } from '@/components/Navbar';
import { PricingSection } from '@/components/PricingSection';
import { SiteFooter } from '@/components/SiteFooter';

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Navbar />
      <PricingSection />
      <SiteFooter />
    </div>
  );
}
