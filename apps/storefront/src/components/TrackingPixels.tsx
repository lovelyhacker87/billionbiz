'use client';

import { parseConsentCookie } from '@billionbiz/theme-sdk';
import Script from 'next/script';
import { useEffect, useState } from 'react';
import { type ResolvedStoreTrackingPixels, getPublicApiBase } from '../lib/store-project-loader';

const META_PIXEL_RE = /^\d{5,20}$/;
const GA4_RE = /^G-[A-Z0-9]{4,16}$/i;
const GTM_RE = /^GTM-[A-Z0-9]{4,16}$/i;

export function TrackingPixels({
  tenantId,
  pixels,
  consentRequired = false,
}: {
  tenantId: string;
  pixels?: ResolvedStoreTrackingPixels;
  consentRequired?: boolean;
}) {
  const [consent, setConsent] = useState<{ analytics: boolean; marketing: boolean }>(() => ({
    analytics: !consentRequired,
    marketing: !consentRequired,
  }));

  useEffect(() => {
    if (!consentRequired) {
      setConsent({ analytics: true, marketing: true });
      return;
    }
    const existing = parseConsentCookie(document.cookie);
    if (existing) {
      setConsent({ analytics: existing.analytics, marketing: existing.marketing });
    }
    const onChange = (event: Event) => {
      const detail = (event as CustomEvent<{ analytics: boolean; marketing: boolean }>).detail;
      if (detail) setConsent({ analytics: detail.analytics, marketing: detail.marketing });
    };
    window.addEventListener('bb:consent-change', onChange);
    return () => window.removeEventListener('bb:consent-change', onChange);
  }, [consentRequired]);

  const metaPixelId =
    consent.marketing && pixels?.metaPixelId && META_PIXEL_RE.test(pixels.metaPixelId.trim())
      ? pixels.metaPixelId.trim()
      : null;
  const ga4Id =
    consent.analytics && pixels?.ga4MeasurementId && GA4_RE.test(pixels.ga4MeasurementId.trim())
      ? pixels.ga4MeasurementId.trim().toUpperCase()
      : null;
  const gtmId =
    consent.analytics && pixels?.gtmContainerId && GTM_RE.test(pixels.gtmContainerId.trim())
      ? pixels.gtmContainerId.trim().toUpperCase()
      : null;

  useEffect(() => {
    const api = getPublicApiBase();
    fetch(`${api}/v1/storefront/${tenantId}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'page_view' }),
    }).catch(() => {});
  }, [tenantId]);

  return (
    <>
      {metaPixelId && (
        <Script id={`bb-meta-pixel-${metaPixelId}`} strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${metaPixelId}');fbq('track','PageView');`}
        </Script>
      )}
      {ga4Id && (
        <>
          <Script
            id={`bb-ga4-src-${ga4Id}`}
            src={`https://www.googletagmanager.com/gtag/js?id=${ga4Id}`}
            strategy="afterInteractive"
          />
          <Script id={`bb-ga4-init-${ga4Id}`} strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ga4Id}');`}
          </Script>
        </>
      )}
      {gtmId && (
        <Script id={`bb-gtm-${gtmId}`} strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtmId}');`}
        </Script>
      )}
    </>
  );
}
