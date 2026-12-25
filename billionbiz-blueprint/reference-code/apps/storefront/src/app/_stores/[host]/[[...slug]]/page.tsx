import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { StoreProjectRenderer } from '../../../../components/StoreProjectRenderer';
import { formatMoney, loadStoreProject } from '../../../../lib/store-project-loader';

interface PageProps {
  params: Promise<{ host: string; slug?: string[] }>;
  searchParams: Promise<{ preview?: string; token?: string; q?: string }>;
}

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const { host, slug = [] } = await params;
  const sp = await searchParams;
  const project = await loadStoreProject({
    host,
    previewToken: sp.preview === 'draft' ? sp.token : undefined,
  });

  if (!project) return { title: 'Store Not Found' };

  const pageKey = slug.length === 0 ? 'home' : slug[0] === 'pages' ? (slug[1] ?? 'home') : 'home';
  const page = project.manifest.pages[pageKey] ?? project.manifest.pages.home;

  return {
    title: page.seoTitle ?? `${page.title} | ${project.manifest.store.name}`,
    description: page.seoDescription ?? project.manifest.footer.tagline,
    robots:
      sp.preview === 'draft' ? { index: false, follow: false } : { index: true, follow: true },
  };
}

export default async function StoreProjectDynamicPage({ params, searchParams }: PageProps) {
  const { host, slug = [] } = await params;
  const sp = await searchParams;
  const isPreviewMode = sp.preview === 'draft' && Boolean(sp.token);

  const project = await loadStoreProject({
    host,
    previewToken: isPreviewMode ? sp.token : undefined,
  });

  if (!project) {
    notFound();
  }

  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? 'billionbiz.tech';

  // 1. Product Detail Route: /products/[handle]
  if (slug[0] === 'products' && slug[1]) {
    const product = project.products.find((p) => p.handle === slug[1]);
    if (!product) notFound();

    return (
      <div className="min-h-screen bg-white text-slate-900">
        <div className="max-w-5xl mx-auto px-6 py-12 grid grid-cols-1 md:grid-cols-2 gap-10">
          <div className="aspect-square rounded-xl bg-slate-100 overflow-hidden">
            {product.featuredImageUrl && (
              <img
                src={product.featuredImageUrl}
                alt={product.title}
                className="w-full h-full object-cover"
              />
            )}
          </div>
          <div>
            <a href="/" className="text-xs text-slate-500 hover:underline">
              ← Back to {project.manifest.store.name}
            </a>
            <h1 className="mt-3 text-3xl font-bold">{product.title}</h1>
            <p className="mt-2 text-2xl font-semibold">
              {formatMoney(
                product.priceMinor,
                project.manifest.store.currency,
                project.manifest.store.locale,
              )}
            </p>
            <div
              className="mt-6 prose prose-sm text-slate-600"
              dangerouslySetInnerHTML={{ __html: product.descriptionHtml }}
            />
            {/* Mount interactive VariantPicker + AddToCart client component here */}
          </div>
        </div>
      </div>
    );
  }

  // 2. Collection Route: /collections/[handle]
  if (slug[0] === 'collections') {
    const handle = slug[1] ?? 'all';
    const items =
      handle === 'all'
        ? project.products
        : project.products.filter((p) => p.collectionHandle === handle);

    return (
      <div className="min-h-screen bg-white text-slate-900 max-w-6xl mx-auto px-6 py-12">
        <a href="/" className="text-xs text-slate-500 hover:underline">
          ← {project.manifest.store.name}
        </a>
        <h1 className="mt-3 text-3xl font-bold capitalize">{handle.replace(/-/g, ' ')}</h1>
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {items.map((p) => (
            <a
              key={p.id}
              href={`/products/${p.handle}`}
              className="border rounded-xl overflow-hidden"
            >
              <div className="aspect-square bg-slate-100">
                {p.featuredImageUrl && (
                  <img
                    src={p.featuredImageUrl}
                    alt={p.title}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              <div className="p-4">
                <div className="font-semibold text-sm">{p.title}</div>
                <div className="mt-1 font-bold text-sm">
                  {formatMoney(
                    p.priceMinor,
                    project.manifest.store.currency,
                    project.manifest.store.locale,
                  )}
                </div>
              </div>
            </a>
          ))}
        </div>
      </div>
    );
  }

  // 3. Home (`/`) and Custom Store Project Pages (`/pages/[slug]`)
  const pageSlug = slug.length === 0 ? 'home' : slug[0] === 'pages' && slug[1] ? slug[1] : 'home';
  if (!project.manifest.pages[pageSlug]) {
    notFound();
  }

  return (
    <StoreProjectRenderer
      initialManifest={project.manifest}
      pageSlug={pageSlug}
      products={project.products}
      isPreviewMode={isPreviewMode}
      rootDomain={rootDomain}
    />
  );
}
