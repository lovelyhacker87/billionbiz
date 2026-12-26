import { Navbar } from '@/components/Navbar';
import { SiteFooter } from '@/components/SiteFooter';
import { REGISTER_URL } from '@/lib/links';
import { ArrowRight, Check } from 'lucide-react';

const TEMPLATES = [
  {
    id: 'minimal',
    name: 'Minimal',
    category: 'Modern D2C',
    font: 'Geist + Newsreader',
    primary: '#064652',
    accent: '#ffbc11',
    surface: '#eeebe2',
    description:
      'Clean editorial spacing with high-contrast product cards and frictionless checkout.',
    features: ['Split hero banner', '4-column product grid', 'FAQ accordion', 'Newsletter capture'],
  },
  {
    id: 'boutique',
    name: 'Boutique',
    category: 'Fashion & editorial',
    font: 'Newsreader + Geist',
    primary: '#7c2d12',
    accent: '#b45309',
    surface: '#f6e3b8',
    description:
      'Warm paper canvas, classic serif headlines, and earthy accents crafted for storytelling brands.',
    features: [
      'Storytelling split layout',
      'Editorial lookbook feel',
      'Verified reviews',
      'Custom about page',
    ],
  },
  {
    id: 'catalog',
    name: 'Catalog',
    category: 'High-SKU retail',
    font: 'Geist + Geist Mono',
    primary: '#053b45',
    accent: '#5a9a20',
    surface: '#e6eff0',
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
    <div className="min-h-screen bg-[#f6f4ee] text-[#1b1d1a]">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center rounded-full bg-[#e6eff0] px-3 py-1 text-[12px] font-medium text-[#064652]">
            Starter store projects
          </span>
          <h1 className="font-editorial mt-4 text-[38px] font-medium leading-[1.12] tracking-[-0.015em] text-[#1b1d1a] sm:text-[46px]">
            Pick a foundation, customize every pixel
          </h1>
          <p className="mt-3 text-[15px] text-[#646660]">
            Every template provisions a complete multi-page storefront project with isolated CSS
            tokens, starter collections, and 1-click editing in the live visual builder.
          </p>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {TEMPLATES.map((tpl) => (
            <div
              key={tpl.id}
              className="flex flex-col overflow-hidden rounded-[12px] border border-[#dedbd0] bg-white transition-colors hover:border-[#c4c1b6]"
            >
              <div
                style={{ backgroundColor: tpl.surface }}
                className="flex h-44 flex-col justify-between border-b border-[#dedbd0] p-6"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#3d3f3a]">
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
                  <div
                    style={{ color: tpl.primary }}
                    className="font-editorial text-3xl font-medium"
                  >
                    {tpl.name}
                  </div>
                  <div className="text-[12px] text-[#4d4f4a]">{tpl.font}</div>
                </div>
              </div>
              <div className="flex flex-1 flex-col justify-between p-6">
                <div>
                  <p className="text-[14px] leading-relaxed text-[#646660]">{tpl.description}</p>
                  <ul className="mt-5 space-y-2 text-[14px] text-[#3d3f3a]">
                    {tpl.features.map((f) => (
                      <li key={f} className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-[#5a9a20]" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <a
                  href={`${REGISTER_URL}?template=${tpl.id}`}
                  className="mt-6 inline-flex h-10 w-full items-center justify-center gap-2 rounded-[8px] bg-[#064652] px-4 text-[14px] font-semibold text-white transition-colors hover:bg-[#0f5563]"
                >
                  Use {tpl.name} <ArrowRight className="h-4 w-4" />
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
