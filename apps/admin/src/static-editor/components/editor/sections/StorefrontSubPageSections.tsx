import React, { useState } from 'react';
import {
  ChevronRight, Star, ShoppingBag, Trash2, Plus, Minus, Lock,
  Package, Truck, CheckCircle2, Clock, Mail, Calendar, Search, ShieldCheck, ArrowRight, Gift
} from 'lucide-react';
import { SAMPLE_PRODUCTS } from '../pdp/types/pdpProductTypes';

const cardBase: React.CSSProperties = {
  backgroundColor: 'var(--theme-bg-card, #ffffff)',
  border: '1px solid var(--theme-border-default, #e2e8f0)',
  borderRadius: 'var(--theme-card-radius, 12px)',
  boxShadow: 'var(--theme-shadow, none)',
};

export const BreadcrumbsSection: React.FC<{ props: Record<string, any> }> = ({ props }) => {
  const { device } = props;
  const pageTitle = props.pageTitle || props.name || 'Shop All Products';
  return (
    <div style={{ width: '100%', padding: device === 'mobile' ? '12px 16px' : '14px 48px', borderBottom: '1px solid var(--theme-border-default, #e2e8f0)', backgroundColor: 'var(--theme-background, #ffffff)' }}>
      <div style={{ maxWidth: props._layoutWidth || 'var(--theme-max-width, 1280px)', margin: '0 auto', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', color: 'var(--theme-text-muted, #64748b)' }}>
        <span>Home</span>
        <ChevronRight size={13} />
        <span>Store</span>
        <ChevronRight size={13} />
        <span style={{ color: 'var(--theme-text-heading, #0f172a)', fontWeight: 600 }}>{pageTitle}</span>
      </div>
    </div>
  );
};

export const ProductListingSection: React.FC<{ props: Record<string, any> }> = ({ props }) => {
  const { device, _pageProps = {} } = props;
  const isMobile = device === 'mobile';
  const isTablet = device === 'tablet';
  const layout = _pageProps.selectedLayout || props.selectedLayout || 'grid-sidebar';
  const showSidebar = layout !== 'grid-full' && layout !== 'grid-minimal' && !isMobile;
  const cols = isMobile ? 2 : isTablet ? 2 : Math.min(4, Number(_pageProps.gridColumns || props.columns || (showSidebar ? 3 : 4)));
  const items = SAMPLE_PRODUCTS.slice(0, Number(_pageProps.productsPerPage || 6));

  return (
    <section style={{ width: '100%', padding: isMobile ? '24px 16px' : '40px 48px', backgroundColor: 'var(--theme-background, #ffffff)' }}>
      <div style={{ maxWidth: props._layoutWidth || 'var(--theme-max-width, 1280px)', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
          <span style={{ fontSize: '13px', color: 'var(--theme-text-muted, #64748b)' }}>
            Showing <strong>{items.length}</strong> catalog products ({_pageProps.productSource || 'all'})
          </span>
          <select style={{ fontSize: '12.5px' }}>
            <option>Sort: Featured</option>
            <option>Price: Low to High</option>
            <option>Price: High to Low</option>
            <option>Newest First</option>
          </select>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: showSidebar ? '230px minmax(0, 1fr)' : 'minmax(0, 1fr)', gap: 'var(--theme-grid-gap, 28px)', alignItems: 'start' }}>
          {showSidebar && (
            <aside className="bb-surface-card" style={{ ...cardBase, padding: '18px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <div>
                <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--theme-text-heading, #0f172a)', marginBottom: '10px' }}>Categories</div>
                {['Apparel', 'Electronics', 'Accessories', 'Home & Living'].map((c) => (
                  <label key={c} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: 'var(--theme-text-body, #334155)', marginBottom: '6px' }}>
                    <input type="checkbox" readOnly checked={c === 'Apparel'} />
                    <span>{c}</span>
                  </label>
                ))}
              </div>
              <div style={{ borderTop: '1px solid var(--theme-border-default, #e2e8f0)', paddingTop: '14px' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--theme-text-heading, #0f172a)', marginBottom: '10px' }}>Price Range</div>
                <div style={{ fontSize: '12.5px', color: 'var(--theme-text-muted, #64748b)' }}>$25 — $450+</div>
              </div>
            </aside>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: isMobile ? '14px' : 'var(--theme-grid-gap, 22px)' }}>
            {items.map((prod) => (
              <div key={prod.id} className="bb-surface-card" style={{ ...cardBase, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <div className="bb-media-frame" style={{ aspectRatio: '1 / 1', backgroundColor: 'var(--theme-bg-surface, #f1f5f9)', overflow: 'hidden' }}>
                  <img src={prod.images[0]} alt={prod.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </div>
                <div style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>
                  <div style={{ fontSize: '11px', color: 'var(--theme-text-muted, #64748b)', textTransform: 'uppercase', fontWeight: 600 }}>{prod.category}</div>
                  <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--theme-text-heading, #0f172a)' }}>{prod.name}</div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto', paddingTop: '6px' }}>
                    <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--theme-brand-primary, #0f172a)' }}>${prod.price.toFixed(2)}</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '12px', color: 'var(--theme-text-muted, #64748b)' }}>
                      <Star size={12} fill="currentColor" color="var(--theme-brand-accent, #f59e0b)" /> {prod.rating}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export const ProductRecommendationsSection: React.FC<{ props: Record<string, any> }> = ({ props }) => {
  const { device } = props;
  const isMobile = device === 'mobile';
  const items = SAMPLE_PRODUCTS.slice(0, isMobile ? 2 : 4);
  return (
    <section style={{ width: '100%', padding: isMobile ? '28px 16px' : '48px 48px', backgroundColor: 'var(--theme-bg-surface, #f8fafc)' }}>
      <div style={{ maxWidth: props._layoutWidth || 'var(--theme-max-width, 1280px)', margin: '0 auto' }}>
        <h2 style={{ margin: '0 0 22px 0', fontSize: isMobile ? '20px' : '26px', fontWeight: 700, color: 'var(--theme-text-heading, #0f172a)', fontFamily: 'var(--theme-h2-font, var(--theme-font-heading)), sans-serif' }}>
          {props.heading || 'You May Also Like'}
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${isMobile ? 2 : 4}, minmax(0, 1fr))`, gap: 'var(--theme-grid-gap, 16px)' }}>
          {items.map((p) => (
            <div key={p.id} className="bb-surface-card" style={{ ...cardBase, overflow: 'hidden' }}>
              <div className="bb-media-frame" style={{ aspectRatio: '1/1', overflow: 'hidden' }}>
                <img src={p.images[0]} alt={p.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </div>
              <div style={{ padding: '12px' }}>
                <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--theme-text-heading, #0f172a)' }}>{p.name}</div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--theme-brand-primary, #0f172a)', marginTop: '4px' }}>${p.price.toFixed(2)}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export const CartItemsSection: React.FC<{ props: Record<string, any> }> = ({ props }) => {
  const { device } = props;
  const isMobile = device === 'mobile';
  const [qty1, setQty1] = useState(1);
  const sample = SAMPLE_PRODUCTS.slice(0, 2);

  return (
    <section style={{ width: '100%', padding: isMobile ? '24px 16px' : '36px 48px', backgroundColor: 'var(--theme-background, #ffffff)' }}>
      <div style={{ maxWidth: props._layoutWidth || '1100px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--theme-text-heading, #0f172a)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
          Your Cart ({qty1 + 1} items)
        </div>
        {sample.map((item, idx) => (
          <div key={item.id} style={{ ...cardBase, padding: '16px', display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
            <img src={item.images[0]} alt={item.name} style={{ width: '74px', height: '74px', borderRadius: '8px', objectFit: 'cover' }} />
            <div style={{ flex: 1, minWidth: '160px' }}>
              <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--theme-text-heading, #0f172a)' }}>{item.name}</div>
              <div style={{ fontSize: '12.5px', color: 'var(--theme-text-muted, #64748b)', marginTop: '2px' }}>{item.category} · In stock</div>
            </div>
            <div style={{ display: 'inline-flex', alignItems: 'center', border: '1px solid var(--theme-border-default, #cbd5e1)', borderRadius: '8px' }}>
              <button type="button" onClick={() => idx === 0 && setQty1(Math.max(1, qty1 - 1))} style={{ padding: '6px 10px', border: 'none', background: 'transparent', cursor: 'pointer' }}><Minus size={13} /></button>
              <span style={{ padding: '0 8px', fontSize: '13px', fontWeight: 600 }}>{idx === 0 ? qty1 : 1}</span>
              <button type="button" onClick={() => idx === 0 && setQty1(qty1 + 1)} style={{ padding: '6px 10px', border: 'none', background: 'transparent', cursor: 'pointer' }}><Plus size={13} /></button>
            </div>
            <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--theme-text-heading, #0f172a)', minWidth: '72px', textAlign: 'right' }}>
              ${(item.price * (idx === 0 ? qty1 : 1)).toFixed(2)}
            </div>
            <button type="button" aria-label="Remove item" style={{ padding: '6px', border: 'none', background: 'transparent', color: '#94a3b8', cursor: 'pointer' }}>
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
};

export const CartSummarySection: React.FC<{ props: Record<string, any> }> = ({ props }) => {
  const { device } = props;
  return (
    <section style={{ width: '100%', padding: device === 'mobile' ? '0 16px 32px' : '0 48px 48px', backgroundColor: 'var(--theme-background, #ffffff)' }}>
      <div style={{ ...cardBase, maxWidth: props._layoutWidth || '1100px', margin: '0 auto', padding: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '20px' }}>
        <div>
          <div style={{ fontSize: '13px', color: 'var(--theme-text-muted, #64748b)' }}>Subtotal (Tax &amp; shipping calculated at checkout)</div>
          <div style={{ fontSize: '24px', fontWeight: 800, color: 'var(--theme-text-heading, #0f172a)', marginTop: '4px' }}>$318.00</div>
        </div>
        <button type="button" className="theme-btn-primary" style={{ padding: '14px 28px', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
          <span>Proceed to Checkout</span>
          <ArrowRight size={16} />
        </button>
      </div>
    </section>
  );
};

export const CheckoutContentSection: React.FC<{ props: Record<string, any> }> = ({ props }) => {
  const { device, _pageProps = {} } = props;
  const isMobile = device === 'mobile';
  return (
    <section style={{ width: '100%', padding: isMobile ? '24px 16px' : '40px 48px', backgroundColor: 'var(--theme-bg-surface, #f8fafc)' }}>
      <div style={{ maxWidth: props._layoutWidth || '1160px', margin: '0 auto', display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1.35fr 0.85fr', gap: '28px', alignItems: 'start' }}>
        <div className="bb-surface-card" style={{ ...cardBase, padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: 'var(--theme-text-heading, #0f172a)' }}>
            {_pageProps.heading || 'Contact & Shipping Details'}
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '12px' }}>
            <input type="text" placeholder="Full Name" readOnly value="Alex Morgan" />
            <input type="email" placeholder="Email Address" readOnly value="alex@example.com" />
          </div>
          <input type="text" placeholder="Street Address" readOnly value="742 Evergreen Terrace" />
          <div style={{ padding: '14px', borderRadius: 'var(--theme-input-radius, 8px)', border: '1px solid var(--theme-brand-primary, #0f172a)', backgroundColor: 'color-mix(in srgb, var(--theme-brand-primary, #0f172a) 5%, transparent)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '13px', fontWeight: 600 }}>Express Courier (2–3 business days)</span>
            <span style={{ fontSize: '13px', fontWeight: 700 }}>Free</span>
          </div>
        </div>

        <div className="bb-surface-card" style={{ ...cardBase, padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: 'var(--theme-text-heading, #0f172a)' }}>Order Summary</h3>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13.5px', color: 'var(--theme-text-body, #334155)' }}>
            <span>Subtotal</span><span>$289.00</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13.5px', color: 'var(--theme-text-body, #334155)' }}>
            <span>Shipping</span><span>Free</span>
          </div>
          <div style={{ borderTop: '1px solid var(--theme-border-default, #e2e8f0)', paddingTop: '12px', display: 'flex', justifyContent: 'space-between', fontSize: '17px', fontWeight: 800 }}>
            <span>Total</span><span>$289.00</span>
          </div>
          <button type="button" className="theme-btn-primary" style={{ width: '100%', padding: '13px 20px', justifyContent: 'center', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Lock size={15} />
            <span>Complete Purchase</span>
          </button>
        </div>
      </div>
    </section>
  );
};

export const CollectionHeroSection: React.FC<{ props: Record<string, any> }> = ({ props }) => (
  <section style={{ width: '100%', padding: '44px 32px', backgroundColor: 'var(--theme-bg-surface, #f8fafc)', borderBottom: '1px solid var(--theme-border-default, #e2e8f0)', textAlign: 'center' }}>
    <div style={{ maxWidth: '720px', margin: '0 auto' }}>
      <span style={{ fontSize: '11.5px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', color: 'var(--theme-brand-primary, #0f172a)' }}>Curated Collection</span>
      <h1 style={{ margin: '8px 0 10px', fontSize: props.device === 'mobile' ? '28px' : '40px', fontWeight: 800, color: 'var(--theme-text-heading, #0f172a)', fontFamily: 'var(--theme-h1-font, var(--theme-font-heading)), sans-serif' }}>
        {props.heading || 'Signature Collection'}
      </h1>
      <p style={{ margin: 0, fontSize: '15px', color: 'var(--theme-text-muted, #64748b)' }}>
        {props.description || 'Explore limited-batch essentials crafted for daily life.'}
      </p>
    </div>
  </section>
);

export const CollectionGridSection: React.FC<{ props: Record<string, any> }> = ({ props }) => {
  const isMobile = props.device === 'mobile';
  const collections = [
    { name: 'Minimalist Living', count: '18 Products', img: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=500&h=400&fit=crop' },
    { name: 'Audio & Studio Gear', count: '12 Products', img: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&h=400&fit=crop' },
    { name: 'Travel Essentials', count: '24 Products', img: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=500&h=400&fit=crop' },
    { name: 'Desk & Workspace', count: '15 Products', img: 'https://images.unsplash.com/photo-1524758631624-e2822e304c36?w=500&h=400&fit=crop' },
  ];
  return (
    <section style={{ width: '100%', padding: isMobile ? '28px 16px' : '48px 48px', backgroundColor: 'var(--theme-background, #ffffff)' }}>
      <div style={{ maxWidth: props._layoutWidth || 'var(--theme-max-width, 1280px)', margin: '0 auto', display: 'grid', gridTemplateColumns: `repeat(${isMobile ? 1 : 2}, minmax(0, 1fr))`, gap: 'var(--theme-grid-gap, 20px)' }}>
        {collections.map((c) => (
          <div key={c.name} className="bb-surface-card bb-media-frame" style={{ ...cardBase, overflow: 'hidden', position: 'relative', height: isMobile ? '220px' : '280px' }}>
            <img src={c.img} alt={c.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, transparent 35%, rgba(15,23,42,0.8) 100%)', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', padding: '20px', color: '#ffffff' }}>
              <div style={{ fontSize: '20px', fontWeight: 700 }}>{c.name}</div>
              <div style={{ fontSize: '12.5px', opacity: 0.85 }}>{c.count}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export const AuthFormSection: React.FC<{ props: Record<string, any>; mode: 'login' | 'register' }> = ({ props, mode }) => (
  <section style={{ width: '100%', padding: props.device === 'mobile' ? '32px 16px' : '64px 24px', backgroundColor: 'var(--theme-bg-surface, #f8fafc)' }}>
    <div className="bb-surface-card" style={{ ...cardBase, maxWidth: '420px', margin: '0 auto', padding: '28px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 800, color: 'var(--theme-text-heading, #0f172a)', textAlign: 'center', fontFamily: 'var(--theme-h2-font, var(--theme-font-heading)), sans-serif' }}>
        {mode === 'login' ? 'Sign In to Your Account' : 'Create Customer Account'}
      </h2>
      {mode === 'register' && (
        <input type="text" placeholder="Full Name" />
      )}
      <input type="email" placeholder="Email Address" />
      <input type="password" placeholder="Password" />
      <button type="button" className="theme-btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
        {mode === 'login' ? 'Sign In' : 'Create Account'}
      </button>
    </div>
  </section>
);

export const OrderSections: React.FC<{ props: Record<string, any>; kind: 'list' | 'info' | 'items' }> = ({ props, kind }) => {
  const isMobile = props.device === 'mobile';
  return (
    <section style={{ width: '100%', padding: isMobile ? '20px 16px' : '28px 48px', backgroundColor: 'var(--theme-background, #ffffff)' }}>
      <div style={{ ...cardBase, maxWidth: '960px', margin: '0 auto', padding: '20px' }}>
        {kind === 'list' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--theme-text-heading, #0f172a)' }}>Recent Orders</div>
            {[
              { id: '#SHM-1048', date: 'Dec 14, 2026', status: 'Delivered', total: '$148.00' },
              { id: '#SHM-1039', date: 'Nov 29, 2026', status: 'In Transit', total: '$249.00' },
            ].map((ord) => (
              <div key={ord.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px', borderRadius: '8px', border: '1px solid var(--theme-border-default, #e2e8f0)' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '13.5px' }}>{ord.id}</div>
                  <div style={{ fontSize: '12px', color: 'var(--theme-text-muted, #64748b)' }}>{ord.date}</div>
                </div>
                <span style={{ padding: '4px 10px', borderRadius: 'var(--theme-badge-radius, 999px)', fontSize: '11.5px', fontWeight: 600, background: 'color-mix(in srgb, var(--theme-state-success, #059669) 12%, transparent)', color: 'var(--theme-state-success, #059669)' }}>{ord.status}</span>
                <div style={{ fontWeight: 700, fontSize: '14px' }}>{ord.total}</div>
              </div>
            ))}
          </div>
        )}
        {kind === 'info' && (
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <div style={{ fontSize: '12px', color: 'var(--theme-text-muted, #64748b)' }}>Order Reference</div>
              <div style={{ fontSize: '18px', fontWeight: 800 }}>#SHM-1048</div>
            </div>
            <div>
              <div style={{ fontSize: '12px', color: 'var(--theme-text-muted, #64748b)' }}>Fulfillment Status</div>
              <div style={{ fontSize: '14px', fontWeight: 700, color: '#059669' }}>Confirmed &amp; Shipped</div>
            </div>
          </div>
        )}
        {kind === 'items' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <ShoppingBag size={20} />
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600, fontSize: '14px' }}>Studio Noise-Canceling Headphones</div>
              <div style={{ fontSize: '12px', color: 'var(--theme-text-muted, #64748b)' }}>Qty: 1 · Midnight Black</div>
            </div>
            <div style={{ fontWeight: 700 }}>$199.00</div>
          </div>
        )}
      </div>
    </section>
  );
};

export const SystemPageContentSection: React.FC<{ props: Record<string, any> }> = ({ props }) => {
  const { pageType, pageProps = {}, device } = props;
  const isMobile = device === 'mobile';

  if (pageType === 'maintenance') {
    return (
      <section style={{ padding: isMobile ? '48px 20px' : '96px 48px', textAlign: 'center', backgroundColor: 'var(--theme-bg-surface, #f8fafc)' }}>
        <div style={{ ...cardBase, maxWidth: '540px', margin: '0 auto', padding: '40px 28px' }}>
          <Clock size={36} color="var(--theme-brand-primary, #0f172a)" style={{ marginBottom: '14px' }} />
          <h1 style={{ margin: '0 0 10px', fontSize: '28px', fontWeight: 800, color: 'var(--theme-text-heading, #0f172a)' }}>
            We&apos;ll Be Right Back
          </h1>
          <p style={{ margin: '0 0 20px', fontSize: '14.5px', color: 'var(--theme-text-muted, #64748b)' }}>
            Estimated return window: <strong>{pageProps.estimatedTime || '2 Hours'}</strong>
          </p>
          <div style={{ display: 'flex', gap: '8px', maxWidth: '360px', margin: '0 auto' }}>
            <input type="email" placeholder="Notify me when live..." style={{ flex: 1 }} />
            <button type="button" className="theme-btn-primary">Notify Me</button>
          </div>
        </div>
      </section>
    );
  }

  if (pageType === 'booking') {
    return (
      <section style={{ padding: isMobile ? '28px 16px' : '56px 48px', backgroundColor: 'var(--theme-background, #ffffff)' }}>
        <div style={{ ...cardBase, maxWidth: '720px', margin: '0 auto', padding: '28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
            <Calendar size={20} color="var(--theme-brand-primary, #0f172a)" />
            <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 700 }}>Book a Consultation ({pageProps.slotDuration || 30} min)</h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: '10px', marginBottom: '18px' }}>
            {['10:00 AM', '11:30 AM', '2:00 PM', '4:15 PM'].map((slot) => (
              <div key={slot} style={{ padding: '10px', borderRadius: '8px', border: '1px solid var(--theme-border-default, #cbd5e1)', textAlign: 'center', fontWeight: 600, fontSize: '13px' }}>
                {slot}
              </div>
            ))}
          </div>
          <button type="button" className="theme-btn-primary">Confirm Reservation</button>
        </div>
      </section>
    );
  }

  if (pageType === 'order-confirmation' || pageType === 'thank-you') {
    return (
      <section style={{ padding: isMobile ? '36px 16px' : '64px 48px', backgroundColor: 'var(--theme-bg-surface, #f8fafc)' }}>
        <div style={{ ...cardBase, maxWidth: '580px', margin: '0 auto', padding: '36px 28px', textAlign: 'center' }}>
          <CheckCircle2 size={42} color="#10b981" style={{ marginBottom: '12px' }} />
          <h1 style={{ margin: '0 0 8px', fontSize: '28px', fontWeight: 800 }}>
            {pageType === 'thank-you' ? 'Thank You for Your Order!' : 'Order #SHM-1048 Confirmed'}
          </h1>
          <p style={{ margin: '0 0 20px', fontSize: '14.5px', color: 'var(--theme-text-muted, #64748b)' }}>
            We&apos;ve sent a receipt and tracking link to your email.
          </p>
          {pageProps.couponOffer && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '8px 14px', borderRadius: '8px', background: '#f0fdf4', color: '#166534', fontSize: '13px', fontWeight: 700, marginBottom: '18px' }}>
              <Gift size={15} /> Next order gift code: {pageProps.couponOffer}
            </div>
          )}
          <div>
            <button type="button" className="theme-btn-primary">Continue Shopping</button>
          </div>
        </div>
      </section>
    );
  }

  if (pageType === 'order-tracking') {
    return (
      <section style={{ padding: isMobile ? '28px 16px' : '56px 48px', backgroundColor: 'var(--theme-background, #ffffff)' }}>
        <div style={{ ...cardBase, maxWidth: '640px', margin: '0 auto', padding: '28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
            <Truck size={20} color="var(--theme-brand-primary, #0f172a)" />
            <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 700 }}>Live Order Tracking</h2>
          </div>
          <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
            <input type="text" readOnly value="SHM-1048" style={{ flex: 1 }} />
            <button type="button" className="theme-btn-primary">Track</button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13.5px', color: '#059669', fontWeight: 600 }}>
            <Package size={16} /> Out for delivery — arrives today by 6:00 PM
          </div>
        </div>
      </section>
    );
  }

  if (pageType === 'forgot-password' || pageType === 'email-verification' || pageType === 'reset-password') {
    const labelMap: Record<string, { title: string; cta: string; icon: any }> = {
      'forgot-password': { title: 'Reset Your Password', cta: 'Send Reset Link', icon: Mail },
      'email-verification': { title: 'Verify Your Email Address', cta: 'Resend Verification Email', icon: ShieldCheck },
      'reset-password': { title: 'Choose a New Password', cta: 'Save Password', icon: Lock },
    };
    const meta = labelMap[pageType];
    const Icon = meta.icon;
    return (
      <section style={{ padding: isMobile ? '36px 16px' : '64px 24px', backgroundColor: 'var(--theme-bg-surface, #f8fafc)' }}>
        <div style={{ ...cardBase, maxWidth: '420px', margin: '0 auto', padding: '28px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <Icon size={28} color="var(--theme-brand-primary, #0f172a)" style={{ margin: '0 auto' }} />
          <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 700 }}>{meta.title}</h2>
          {pageType !== 'email-verification' && (
            <input type={pageType === 'reset-password' ? 'password' : 'email'} placeholder={pageType === 'reset-password' ? 'New password' : 'Email address'} />
          )}
          <button type="button" className="theme-btn-primary" style={{ width: '100%', justifyContent: 'center' }}>{meta.cta}</button>
        </div>
      </section>
    );
  }

  return (
    <section style={{ padding: '48px 24px', textAlign: 'center', backgroundColor: 'var(--theme-background, #ffffff)' }}>
      <div style={{ ...cardBase, maxWidth: '640px', margin: '0 auto', padding: '32px' }}>
        <Search size={26} color="var(--theme-brand-primary, #0f172a)" style={{ marginBottom: '10px' }} />
        <h2 style={{ margin: '0 0 8px', fontSize: '22px', fontWeight: 700 }}>{pageProps.pageTitle || props.name || 'Custom Storefront Page'}</h2>
        <p style={{ margin: 0, fontSize: '14px', color: 'var(--theme-text-muted, #64748b)' }}>
          {pageProps.introduction || 'Add sections from the left sidebar to customize this page layout and content.'}
        </p>
      </div>
    </section>
  );
};
