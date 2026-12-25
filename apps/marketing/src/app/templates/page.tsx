import { Navbar } from '@/components/Navbar';
import { SiteFooter } from '@/components/SiteFooter';
import { REGISTER_URL } from '@/lib/links';
import { Badge, Button } from '@billionbiz/ui';
import { ArrowRight, Check } from 'lucide-react';

const TEMPLATES = [
  {
    id: 'minimal',
    name: 'Minimal',
    category: 'Modern D2C',
    font: 'Plus Jakarta Sans + Inter',
    primary: '#0F172A',
    accent: '#2563EB',
    surface: '#F8FAFC',
    description:
      'Clean Swiss editorial spacing with high-contrast product cards and frictionless checkout.',
    features: ['Split hero banner', '4-column product grid', 'FAQ accordion', 'Newsletter capture'],
  },
  {
    id: 'boutique',
    name: 'Boutique',
    category: 'Fashion & Editorial',
    font: 'Playfair Display + DM Sans',
    primary: '#7C2D12',
    accent: '#B45309',
    surface: '#FAF8F5',
    description:
      'Warm ivory canvas, classic serif headlines, and terracotta accents crafted for storytelling brands.',
    features: [
      'Storytelling split layout',
      'Editorial lookbook feel',
      'Verified reviews',
      'Custom About page',
    ],
  },
  {
    id: 'catalog',
    name: 'Catalog',
    category: 'High-SKU Retail',
    font: 'Space Grotesk + Inter',
    primary: '#059669',
    accent: '#0D9488',
    surface: '#F1F5F9',
    description:
      'Dense, fast-scanning category grids engineered for stores with hundreds of products and instant search.',
    features: [
      'Collection grid first',
      'Quick-add cart buttons',
      'Instant search bar',
      'Trust badges strip',
    ],
  },
];

export default function TemplatesPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <Badge tone="emerald">Starter Store Projects</Badge>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-slate-950">
            Pick a foundation, customize every pixel
          </h1>
          <p className="mt-3 text-base text-slate-600">
            Every template provisions a complete multi-page storefront project with isolated CSS
            tokens, starter collections, and 1-click editing in the live visual builder.
          </p>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-3">
          {TEMPLATES.map((tpl) => (
            <div
              key={tpl.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-shadow hover:shadow-md"
            >
              <div
                style={{ backgroundColor: tpl.surface }}
                className="flex h-44 flex-col justify-between border-b border-slate-200 p-6"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 shadow-xs">
                    {tpl.category}
                  </span>
                  <div className="flex gap-1.5">
                    <span
                      style={{ backgroundColor: tpl.primary }}
                      className="h-4 w-4 rounded-full border border-white"
                    />
                    <span
                      style={{ backgroundColor: tpl.accent }}
                      className="h-4 w-4 rounded-full border border-white"
                    />
                  </div>
                </div>
                <div>
                  <div style={{ color: tpl.primary }} className="text-2xl font-bold">
                    {tpl.name}
                  </div>
                  <div className="text-xs text-slate-500">{tpl.font}</div>
                </div>
              </div>
              <div className="flex flex-1 flex-col justify-between p-6">
                <div>
                  <p className="text-sm leading-relaxed text-slate-600">{tpl.description}</p>
                  <ul className="mt-5 space-y-2 text-sm text-slate-700">
                    {tpl.features.map((f) => (
                      <li key={f} className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-emerald-600" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <a href={`${REGISTER_URL}?template=${tpl.id}`} className="mt-6 block">
                  <Button variant="primary" className="w-full">
                    Use {tpl.name} <ArrowRight className="h-4 w-4" />
                  </Button>
                </a>
              </div>
            </div>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
