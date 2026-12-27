import { CheckCircle2 } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BuyerAccountClient } from '../../../../components/BuyerAccountClient';
import { StoreCartProvider } from '../../../../components/CartContext';
import { CartPageClient } from '../../../../components/CartPageClient';
import { CheckoutPageClient } from '../../../../components/CheckoutPageClient';
import { ProductDetailClient } from '../../../../components/ProductDetailClient';
import { SearchPageClient } from '../../../../components/SearchPageClient';
import { StoreChrome } from '../../../../components/StoreChrome';
import { StoreProjectRenderer } from '../../../../components/StoreProjectRenderer';
import { TrackingPixels } from '../../../../components/TrackingPixels';
import {
  formatMoney,
  loadProductReviewsSummary,
  loadStoreBoot,
  loadStoreCollection,
  loadStoreCollections,
  loadStoreProduct,
  loadStoreProject,
  stripHtmlToText,
} from '../../../../lib/store-project-loader';

function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: Safe JSON-LD serialization with `<` escaped
      dangerouslySetInnerHTML={{ __html: safeJsonLd(data) }}
    />
  );
}

interface PageProps {
  params: Promise<{ host: string; slug?: string[] }>;
  searchParams: Promise<{
    preview?: string;
    token?: string;
    q?: string;
    code?: string;
    recover?: string;
    page?: string;
    sort?: string;
  }>;
}

const API_BASE =
  process.env.INTERNAL_API_URL ??
  process.env.API_BASE_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  'http://localhost:8080';

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const { host, slug = [] } = await params;
  const sp = await searchParams;
  const project = await loadStoreBoot({
    host,
    previewToken: sp.preview === 'draft' ? sp.token : undefined,
  });

  if (!project) return { title: 'Store Not Found' };

  const canonicalPath = slug.length > 0 ? `/${slug.join('/')}` : '/';
  const canonicalUrl = `https://${project.primaryHost}${canonicalPath}`;

  if (slug[0] === 'products' && slug[1]) {
    const prodData = await loadStoreProduct(project.tenantId, slug[1]);
    if (prodData?.product) {
      const desc =
        stripHtmlToText(prodData.product.descriptionHtml).slice(0, 160) ||
        project.manifest.footer.tagline;
      return {
        title: `${prodData.product.title} | ${project.manifest.store.name}`,
        description: desc,
        alternates: { canonical: canonicalUrl },
        openGraph: {
          title: prodData.product.title,
          description: desc,
          url: canonicalUrl,
          type: 'website',
          ...(prodData.product.featuredImageUrl
            ? { images: [{ url: prodData.product.featuredImageUrl }] }
            : {}),
        },
        robots:
          sp.preview === 'draft' ? { index: false, follow: false } : { index: true, follow: true },
      };
    }
  }

  const pageKey = slug.length === 0 ? 'home' : slug[0] === 'pages' ? (slug[1] ?? 'home') : 'home';
  const page = project.manifest.pages[pageKey] ?? project.manifest.pages.home;
  const metaTitle =
    page?.seoTitle ??
    `${page?.title ?? project.manifest.store.name} | ${project.manifest.store.name}`;
  const metaDesc = page?.seoDescription ?? project.manifest.footer.tagline;

  return {
    title: metaTitle,
    description: metaDesc,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: metaTitle,
      description: metaDesc,
      url: canonicalUrl,
      siteName: project.manifest.store.name,
      type: 'website',
    },
    robots:
      sp.preview === 'draft' ? { index: false, follow: false } : { index: true, follow: true },
  };
}

export default async function StoreProjectDynamicPage({ params, searchParams }: PageProps) {
  const { host, slug = [] } = await params;
  const sp = await searchParams;
  const isPreviewMode = sp.preview === 'draft' && Boolean(sp.token);

  const project = await loadStoreBoot({
    host,
    previewToken: isPreviewMode ? sp.token : undefined,
  });

  if (!project) {
    notFound();
  }

  // Soft-lock storefront when trial expired unpaid, 5-day grace elapsed, or plan CANCELED
  if (project.isSoftLocked && !isPreviewMode) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f5f5ee] px-6 py-16 text-center text-[#202019]">
        <section className="w-full max-w-md rounded-[18px] border border-[#d9ddda] bg-white p-10 shadow-xs">
          <h1 className="text-2xl font-semibold">{project.manifest.store.name}</h1>
          <p className="mt-2 text-sm text-[#767771]">
            This store is temporarily paused. If you are the store owner, please update your billing
            plan in Admin → Settings → Billing.
          </p>
        </section>
      </main>
    );
  }

  const rootDomain =
    process.env.NEXT_PUBLIC_PLATFORM_DOMAIN ?? process.env.ROOT_DOMAIN ?? 'sterova.tech';
  const { manifest, tenantId } = project;
  const orgJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: manifest.store.name,
    url: `https://${project.primaryHost}`,
    ...(manifest.header.logoUrl ? { logo: manifest.header.logoUrl } : {}),
    ...(manifest.store.contactEmail
      ? {
          contactPoint: {
            '@type': 'ContactPoint',
            email: manifest.store.contactEmail,
            contactType: 'customer service',
          },
        }
      : {}),
  };
  const wrap = (node: React.ReactNode) => (
    <StoreCartProvider
      tenantId={tenantId}
      currency={manifest.store.currency}
      locale={manifest.store.locale}
    >
      {!isPreviewMode && (
        <TrackingPixels
          tenantId={tenantId}
          pixels={project.trackingPixels}
          consentRequired={Boolean(manifest.globalChrome?.cookieConsent?.enabled)}
        />
      )}
      <JsonLd data={orgJsonLd} />
      {node}
    </StoreCartProvider>
  );

  // 1. /collections (index — granularly cached `store:<tenantId>:collections`)
  if (slug[0] === 'collections' && !slug[1]) {
    const [{ collections }, allCol] = await Promise.all([
      loadStoreCollections(tenantId),
      loadStoreCollection(tenantId, 'all', { limit: 1 }),
    ]);
    return wrap(
      <StoreChrome manifest={manifest}>
        <div style={{ maxWidth: 'var(--bb-container)' }} className="mx-auto px-6 py-12">
          <h1 style={{ fontFamily: 'var(--bb-font-heading)' }} className="text-3xl font-bold">
            Collections
          </h1>
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3">
            <a
              href="/collections/all"
              style={{
                backgroundColor: 'var(--bb-surface)',
                border: '1px solid var(--bb-border)',
                borderRadius: 'var(--bb-radius)',
              }}
              className="p-6 hover:shadow-md"
            >
              <h2 className="text-lg font-bold">All Products</h2>
              <p style={{ color: 'var(--bb-muted)' }} className="mt-1 text-sm">
                Browse all {allCol?.total ?? 0} items in our catalog.
              </p>
            </a>
            {collections.map((col) => (
              <a
                key={col.id}
                href={`/collections/${col.handle}`}
                style={{
                  backgroundColor: 'var(--bb-surface)',
                  border: '1px solid var(--bb-border)',
                  borderRadius: 'var(--bb-radius)',
                }}
                className="p-6 hover:shadow-md"
              >
                <h2 className="text-lg font-bold">{col.title}</h2>
                <p style={{ color: 'var(--bb-muted)' }} className="mt-1 text-sm">
                  {col.description}
                </p>
              </a>
            ))}
          </div>
        </div>
      </StoreChrome>,
    );
  }

  // 2. /collections/[handle] (paginated, sorted, filtered)
  if (slug[0] === 'collections' && slug[1]) {
    const handle = slug[1];
    const colData = await loadStoreCollection(tenantId, handle, {
      page: Number(sp.page ?? 1) || 1,
      limit: 24,
      sort: sp.sort ?? 'newest',
    });
    if (!colData) notFound();
    const { collection, products: items } = colData;

    return wrap(
      <StoreChrome manifest={manifest}>
        <div style={{ maxWidth: 'var(--bb-container)' }} className="mx-auto px-6 py-12">
          <a
            href="/collections"
            className="text-xs hover:underline"
            style={{ color: 'var(--bb-muted)' }}
          >
            ← All Collections
          </a>
          <h1
            style={{ fontFamily: 'var(--bb-font-heading)' }}
            className="mt-2 text-3xl font-bold capitalize"
          >
            {collection?.title ?? (handle === 'all' ? 'All Products' : handle.replace(/-/g, ' '))}
          </h1>
          {collection?.description && (
            <p style={{ color: 'var(--bb-muted)' }} className="mt-2 max-w-2xl text-sm">
              {collection.description}
            </p>
          )}
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {items.map((p) => (
              <a
                key={p.id}
                href={`/products/${p.handle}`}
                style={{
                  backgroundColor: 'var(--bb-surface)',
                  border: '1px solid var(--bb-border)',
                  borderRadius: 'var(--bb-radius)',
                }}
                className="group overflow-hidden"
              >
                <div className="aspect-square overflow-hidden bg-slate-100">
                  {p.featuredImageUrl && (
                    <img
                      src={p.featuredImageUrl}
                      alt={p.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  )}
                </div>
                <div className="p-4">
                  <div className="text-sm font-semibold">{p.title}</div>
                  <div className="mt-1 flex items-center gap-2 text-sm font-bold">
                    <span>
                      {formatMoney(p.priceMinor, manifest.store.currency, manifest.store.locale)}
                    </span>
                    {p.compareAtMinor && p.compareAtMinor > p.priceMinor && (
                      <span
                        style={{ color: 'var(--bb-muted)' }}
                        className="text-xs font-normal line-through"
                      >
                        {formatMoney(
                          p.compareAtMinor,
                          manifest.store.currency,
                          manifest.store.locale,
                        )}
                      </span>
                    )}
                  </div>
                </div>
              </a>
            ))}
          </div>
        </div>
      </StoreChrome>,
    );
  }

  // 3. /products/[handle] (granularly cached `store:<tenantId>:product:<handle>`)
  if (slug[0] === 'products' && slug[1]) {
    const [prodData, reviewSummary] = await Promise.all([
      loadStoreProduct(tenantId, slug[1]),
      loadProductReviewsSummary(tenantId, slug[1]),
    ]);
    if (!prodData) notFound();
    const { product } = prodData;
    const anyInStock =
      product.variants.length === 0 ||
      product.variants.some((v) => !v.trackInventory || v.inventoryQty > 0);
    const productJsonLd = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.title,
      description: stripHtmlToText(product.descriptionHtml).slice(0, 500),
      url: `https://${project.primaryHost}/products/${product.handle}`,
      ...(product.featuredImageUrl ? { image: [product.featuredImageUrl] } : {}),
      offers: {
        '@type': 'Offer',
        priceCurrency: manifest.store.currency,
        price: (product.priceMinor / 100).toFixed(2),
        availability: anyInStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        url: `https://${project.primaryHost}/products/${product.handle}`,
      },
      ...(reviewSummary.totalReviews > 0
        ? {
            aggregateRating: {
              '@type': 'AggregateRating',
              ratingValue: reviewSummary.averageRating,
              reviewCount: reviewSummary.totalReviews,
            },
          }
        : {}),
    };
    const breadcrumbJsonLd = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `https://${project.primaryHost}/` },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Products',
          item: `https://${project.primaryHost}/collections/all`,
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: product.title,
          item: `https://${project.primaryHost}/products/${product.handle}`,
        },
      ],
    };
    return wrap(
      <>
        <JsonLd data={productJsonLd} />
        <JsonLd data={breadcrumbJsonLd} />
        <ProductDetailClient
          manifest={manifest}
          tenantId={tenantId}
          product={product}
          relatedProducts={prodData.relatedProducts}
        />
      </>,
    );
  }

  // 4. /search
  if (slug[0] === 'search') {
    return wrap(
      <SearchPageClient manifest={manifest} tenantId={tenantId} initialQuery={sp.q ?? ''} />,
    );
  }

  // 5. /cart
  if (slug[0] === 'cart') {
    return wrap(<CartPageClient manifest={manifest} tenantId={tenantId} />);
  }

  // 6. /checkout
  if (slug[0] === 'checkout') {
    return wrap(
      <CheckoutPageClient
        manifest={manifest}
        tenantId={tenantId}
        initialDiscountCode={sp.code}
        recoveryToken={sp.recover}
      />,
    );
  }

  // 7. /orders/[orderNumber]
  if (slug[0] === 'orders' && slug[1]) {
    const orderNumber = decodeURIComponent(slug[1]);
    const res = await fetch(
      `${API_BASE}/v1/storefront/${tenantId}/orders/${encodeURIComponent(orderNumber)}`,
      { cache: 'no-store' },
    );
    if (!res.ok) notFound();
    const data = (await res.json()) as {
      order: {
        orderNumber: string;
        customerEmail: string;
        status: string;
        paymentStatus: string;
        fulfillmentStatus: string;
        subtotalMinor: number;
        discountMinor: number;
        shippingMinor: number;
        totalMinor: number;
        currency: string;
        createdAt: string;
      };
      items: Array<{
        id: string;
        title: string;
        variantTitle: string;
        quantity: number;
        lineTotalMinor: number;
      }>;
    };

    return wrap(
      <StoreChrome manifest={manifest}>
        <div style={{ maxWidth: 'var(--bb-container)' }} className="mx-auto max-w-2xl px-6 py-12">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-8 w-8 text-emerald-600" />
            <div>
              <h1 style={{ fontFamily: 'var(--bb-font-heading)' }} className="text-2xl font-bold">
                Order Confirmed — {data.order.orderNumber}
              </h1>
              <p style={{ color: 'var(--bb-muted)' }} className="text-sm">
                Confirmation saved for {data.order.customerEmail}
              </p>
            </div>
          </div>
          <div
            style={{
              backgroundColor: 'var(--bb-surface)',
              border: '1px solid var(--bb-border)',
              borderRadius: 'var(--bb-radius)',
            }}
            className="mt-8 space-y-4 p-6"
          >
            <div className="flex justify-between text-xs uppercase opacity-70">
              <span>Status: {data.order.status}</span>
              <span>Payment: {data.order.paymentStatus}</span>
              <span>Fulfillment: {data.order.fulfillmentStatus}</span>
            </div>
            <ul className="divide-y divide-black/10">
              {data.items.map((item) => (
                <li key={item.id} className="flex justify-between py-3 text-sm">
                  <span>
                    {item.title} ({item.variantTitle}) × {item.quantity}
                  </span>
                  <span className="font-semibold">
                    {formatMoney(item.lineTotalMinor, data.order.currency, manifest.store.locale)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="flex justify-between border-t border-black/10 pt-4 text-base font-bold">
              <span>Total</span>
              <span>
                {formatMoney(data.order.totalMinor, data.order.currency, manifest.store.locale)}
              </span>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <a
              href={`${API_BASE}/v1/storefront/${tenantId}/orders/${encodeURIComponent(data.order.orderNumber)}/invoice.pdf`}
              target="_blank"
              rel="noreferrer"
              style={{
                backgroundColor: 'var(--bb-primary)',
                color: 'var(--bb-primary-fg)',
                borderRadius: 'var(--bb-radius)',
              }}
              className="inline-flex h-10 items-center px-4 text-xs font-semibold hover:opacity-90"
            >
              Download GST Invoice (PDF)
            </a>
            <a href="/collections/all" className="text-sm font-semibold underline">
              ← Continue shopping
            </a>
          </div>
        </div>
      </StoreChrome>,
    );
  }

  // 8. /account
  if (slug[0] === 'account') {
    return wrap(<BuyerAccountClient manifest={manifest} tenantId={tenantId} />);
  }

  // 9. Home (`/`) and Custom Store Pages (`/pages/[slug]`)
  const pageSlug = slug.length === 0 ? 'home' : slug[0] === 'pages' && slug[1] ? slug[1] : null;
  if (!pageSlug || !manifest.pages[pageSlug]) {
    notFound();
  }

  const fullProject = await loadStoreProject({
    host,
    previewToken: isPreviewMode ? sp.token : undefined,
  });

  return wrap(
    <StoreProjectRenderer
      tenantId={tenantId}
      initialManifest={manifest}
      pageSlug={pageSlug}
      collections={fullProject?.collections ?? []}
      products={fullProject?.products ?? []}
      isPreviewMode={isPreviewMode}
      rootDomain={rootDomain}
    />,
  );
}
