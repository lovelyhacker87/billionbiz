import { Navbar } from '@/components/Navbar';
import { PricingSection } from '@/components/PricingSection';

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Navbar />
      <PricingSection />
    </div>
  );
}
