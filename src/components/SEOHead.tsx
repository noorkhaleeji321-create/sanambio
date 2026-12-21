import React, { useEffect } from 'react';
import { useStore } from '../context/StoreContext';
import { FAQS } from '../data/initialData';
import { formatImageUrl } from '../lib/videoUtils';

function extractVerificationToken(raw?: string): string {
  const val = (raw || '').trim();
  if (!val) return '';
  const match = val.match(/content\s*=\s*["']([^"']+)["']/i);
  return match ? match[1].trim() : val;
}

/**
 * SEOHead: Injects and manages dynamic meta tags, canonical URL, hreflang,
 * OpenGraph/Twitter image cards, Google verification, and Schema.org JSON-LD.
 */
export const SEOHead: React.FC = () => {
  const { settings, offers, reviews } = useStore();

  useEffect(() => {
    const seo = settings.seo;

    // 1. Dynamic Page Title
    const title =
      seo?.metaTitle ||
      `${settings.storeName} - كريم التدليك الموضعي للمفاصل والعضلات | ${settings.brandTagline || 'Rheumatoid Arthritis Miracle Cream'}`;
    document.title = title;

    const setMetaTag = (attrName: 'name' | 'property', attrValue: string, content: string) => {
      if (!content) return;
      let el = document.querySelector(`meta[${attrName}="${attrValue}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attrName, attrValue);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    const setLinkTag = (rel: string, attrs: Record<string, string>, selectorAttr?: string) => {
      const selector = selectorAttr ? `link[rel="${rel}"][${selectorAttr}]` : `link[rel="${rel}"]`;
      let link = document.querySelector(selector) as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement('link');
        link.setAttribute('rel', rel);
        document.head.appendChild(link);
      }
      Object.entries(attrs).forEach(([k, v]) => link!.setAttribute(k, v));
    };

    // 2. Meta Description & Social Descriptions
    const desc =
      seo?.metaDescription ||
      settings.heroSubheadline ||
      'كريم المعجزة (Rheumatoid Arthritis Miracle Cream) من Afrique Soap، كريم التدليك الموضعي للمفاصل والعضلات لراحة الركبتين والظهر والرقبة.';
    setMetaTag('name', 'description', desc);
    setMetaTag('property', 'og:description', desc);
    setMetaTag('name', 'twitter:description', desc);

    // 3. Keywords & Author
    const keywords =
      seo?.keywords ||
      'كريم المعجزة, Rheumatoid Arthritis Miracle Cream, Afrique Soap, كريم التدليك الموضعي, آلام المفاصل والعضلات, راحة الركبتين, آلام الظهر, آلام الرقبة, المغرب';
    setMetaTag('name', 'keywords', keywords);
    setMetaTag('name', 'author', settings.storeName || 'كريم المعجزة');

    // 4. OpenGraph & Twitter Titles + Images
    setMetaTag('property', 'og:title', title);
    setMetaTag('name', 'twitter:title', title);
    setMetaTag('property', 'og:site_name', settings.storeName || 'كريم المعجزة');

    const primaryImage = formatImageUrl(
      settings.media?.heroProductImage || settings.media?.productGallery?.[0],
      'https://www.sanambio.online/assets/aistudio/product-0093_694e2984.webp'
    );
    setMetaTag('property', 'og:image', primaryImage);
    setMetaTag('name', 'twitter:image', primaryImage);
    setMetaTag('property', 'og:image:alt', title);
    setMetaTag('name', 'twitter:image:alt', settings.storeName || 'كريم المعجزة');

    // 5. Canonical URL & hreflang alternates (strictly normalized to official www domain)
    const OFFICIAL_CANONICAL = 'https://www.sanambio.online/';
    const rawCanonical = (seo?.canonicalUrl || '').trim();
    const canonical = (() => {
      if (rawCanonical) {
        try {
          const parsed = new URL(rawCanonical);
          const host = parsed.hostname.toLowerCase();
          if (
            host === 'sanambio.ma' ||
            host === 'www.sanambio.ma' ||
            host === 'sanambio.online' ||
            host === 'www.sanambio.online' ||
            host.endsWith('.vercel.app')
          ) {
            return OFFICIAL_CANONICAL;
          }
          return rawCanonical;
        } catch {
          return OFFICIAL_CANONICAL;
        }
      }
      if (typeof window !== 'undefined') {
        const host = window.location.hostname.toLowerCase();
        if (
          host === 'sanambio.ma' ||
          host === 'www.sanambio.ma' ||
          host === 'sanambio.online' ||
          host === 'www.sanambio.online' ||
          host.endsWith('.vercel.app')
        ) {
          return `${OFFICIAL_CANONICAL}${window.location.pathname.replace(/^\/+/, '')}`;
        }
        return `${window.location.origin}${window.location.pathname}`;
      }
      return OFFICIAL_CANONICAL;
    })();
    setLinkTag('canonical', { href: canonical });
    setLinkTag('alternate', { hreflang: 'ar-MA', href: canonical }, 'hreflang="ar-MA"');
    setLinkTag('alternate', { hreflang: 'ar', href: canonical }, 'hreflang="ar"');
    setLinkTag('alternate', { hreflang: 'x-default', href: canonical }, 'hreflang="x-default"');
    setMetaTag('property', 'og:url', canonical);

    // 6. Google Search Console Verification Meta Tag
    const verificationToken = extractVerificationToken(seo?.googleSiteVerification);
    const existingGsc = document.querySelector('meta[name="google-site-verification"]') as HTMLMetaElement | null;
    if (verificationToken) {
      setMetaTag('name', 'google-site-verification', verificationToken);
    } else if (existingGsc) {
      existingGsc.remove();
    }

    // 7. Dynamic Schema.org Structured Data (JSON-LD)
    const ldId = 'miracle-cream-jsonld';
    let ldScript = document.getElementById(ldId) as HTMLScriptElement | null;
    if (seo?.enableStructuredData !== false) {
      const approvedReviews = reviews.filter((r) => r.status === 'approved');
      const reviewCount = approvedReviews.length || 1;
      const ratingAvg =
        approvedReviews.length > 0
          ? Number((approvedReviews.reduce((acc, r) => acc + r.rating, 0) / approvedReviews.length).toFixed(1))
          : 4.9;

      const prices = offers.map((o) => Number(o.price)).filter((p) => Number.isFinite(p) && p > 0);
      const lowPrice = prices.length > 0 ? Math.min(...prices) : 199;
      const highPrice = prices.length > 0 ? Math.max(...prices) : 399;

      const productImages = Array.from(
        new Set(
          [
            primaryImage,
            ...(settings.media?.productGallery || []).map((img) => formatImageUrl(img, primaryImage)),
            formatImageUrl(settings.media?.lifestyleImage, primaryImage),
          ].filter(Boolean)
        )
      ).slice(0, 6);

      const faqItems = (settings.faqs && settings.faqs.length > 0 ? settings.faqs : FAQS).filter(
        (item) => item.q?.trim() && item.a?.trim()
      );

      const jsonLd = {
        '@context': 'https://schema.org/',
        '@graph': [
          {
            '@type': 'WebSite',
            '@id': `${canonical}#website`,
            url: canonical,
            name: settings.storeName || 'كريم المعجزة',
            description: desc,
            inLanguage: 'ar-MA',
          },
          {
            '@type': 'Product',
            '@id': `${canonical}#product`,
            name: title,
            image: productImages,
            description: desc,
            sku: 'MRC-100ML',
            brand: {
              '@type': 'Brand',
              name: settings.storeName || 'Afrique Soap - كريم المعجزة',
            },
            aggregateRating: {
              '@type': 'AggregateRating',
              ratingValue: String(ratingAvg),
              reviewCount: String(reviewCount),
              bestRating: '5',
              worstRating: '1',
            },
            offers: {
              '@type': 'AggregateOffer',
              priceCurrency: 'MAD',
              lowPrice: String(lowPrice),
              highPrice: String(highPrice),
              offerCount: String(offers.length || 3),
              availability: 'https://schema.org/InStock',
              itemCondition: 'https://schema.org/NewCondition',
            },
          },
          {
            '@type': 'LocalBusiness',
            '@id': `${canonical}#store`,
            name: settings.storeName || 'كريم المعجزة',
            image: primaryImage,
            telephone: settings.phone || '+212775044615',
            priceRange: `${lowPrice} MAD - ${highPrice} MAD`,
            address: {
              '@type': 'PostalAddress',
              addressCountry: 'MA',
              addressRegion: 'Morocco',
            },
            paymentAccepted: 'Cash on Delivery (COD), Bank Transfer',
            currenciesAccepted: 'MAD',
          },
          {
            '@type': 'FAQPage',
            '@id': `${canonical}#faq`,
            mainEntity: faqItems.map((item) => ({
              '@type': 'Question',
              name: item.q,
              acceptedAnswer: {
                '@type': 'Answer',
                text: item.a,
              },
            })),
          },
        ],
      };

      if (!ldScript) {
        ldScript = document.createElement('script');
        ldScript.id = ldId;
        ldScript.type = 'application/ld+json';
        document.head.appendChild(ldScript);
      }
      ldScript.textContent = JSON.stringify(jsonLd);
    } else if (ldScript) {
      ldScript.remove();
    }
  }, [
    settings.seo,
    settings.storeName,
    settings.brandTagline,
    settings.heroSubheadline,
    settings.phone,
    settings.faqs,
    settings.media?.heroProductImage,
    settings.media?.productGallery,
    settings.media?.lifestyleImage,
    offers,
    reviews,
  ]);

  return null;
};
