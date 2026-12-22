import { normalizeSchemaCategory, getOptimizedImageUrl, stripHtml, cleanFaqQuestion, getDefaultOrigin } from '../../../seo/utils';
import { normalizeNonWwwDomain, categoryToSlug, isRootAllAppsCategory } from '../../../lib/seoUtils';
import { normalizeUrlSlugSegment } from '../../../lib/urlNormalizer';

function resolveClientOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return normalizeNonWwwDomain(window.location.origin);
  }
  return getDefaultOrigin();
}

export function buildSoftwareSchema(app: any, desc: string, hasLiveReviews: boolean, realRatingVal: number, realReviewCount: number) {
  const baseOrigin = resolveClientOrigin();
  const cleanSlug = encodeURIComponent(normalizeUrlSlugSegment(app?.slug || app?.id));
  const appUrl = `${baseOrigin}/app/${cleanSlug}`;
  const configuredCount = parseInt(String(app.review_count || app.reviews || '').replace(/[^0-9]/g, ''), 10) || 0;
  const validCount = Math.round(hasLiveReviews && realReviewCount > 0 ? realReviewCount : (realReviewCount > 0 ? realReviewCount : configuredCount));
  const ratingValue = parseFloat(realRatingVal.toFixed(1));
  const rawImg = app.icon_url || app.og_image_url || '';
  const optimizedImg = getOptimizedImageUrl(rawImg, 512) || rawImg;

  const schema: any = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": `${appUrl}#software`,
    "name": app.name,
    "url": appUrl,
    ...(desc ? { "description": desc } : {}),
    "applicationCategory": normalizeSchemaCategory(app.category),
    "operatingSystem": "Android",
    ...(app.version ? { "softwareVersion": app.version } : {}),
    ...(app.file_size ? { "fileSize": app.file_size } : {}),
    ...(optimizedImg ? { "image": optimizedImg } : {}),
    ...(app.developer || app.name ? {
      "author": {
        "@type": "Organization",
        "name": app.developer || app.name
      }
    } : {}),
    "offers": {
      "@type": "Offer",
      "price": "0",
      "priceCurrency": "INR"
    }
  };

  if (validCount > 0 && ratingValue > 0) {
    schema["aggregateRating"] = {
      "@type": "AggregateRating",
      "ratingValue": ratingValue,
      "ratingCount": validCount,
      "bestRating": 5,
      "worstRating": 1
    };
  }

  if (Array.isArray(app.screenshots) && app.screenshots.length > 0) {
    schema["screenshot"] = app.screenshots.map((s: string) => getOptimizedImageUrl(s, 1024) || s);
  }

  return schema;
}

export function buildWebPageSchema(app: any, title: string, desc: string) {
  const baseOrigin = resolveClientOrigin();
  const cleanSlug = encodeURIComponent(normalizeUrlSlugSegment(app?.slug || app?.id));
  const appUrl = `${baseOrigin}/app/${cleanSlug}`;
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${appUrl}#webpage`,
    "url": appUrl,
    "name": title,
    "headline": title,
    "description": desc,
    "inLanguage": "en",
    "mainEntity": {
      "@id": `${appUrl}#software`
    }
  };
}

export function buildBreadcrumbSchema(app: any, specificCategory: string) {
  const baseOrigin = resolveClientOrigin();
  const breadcrumbElements: any[] = [
    {
      "@type": "ListItem",
      "position": 1,
      "name": "Home",
      "item": baseOrigin ? `${baseOrigin}/` : "/"
    }
  ];

  const categorySlug = specificCategory && !isRootAllAppsCategory(specificCategory)
    ? categoryToSlug(specificCategory)
    : '';

  const cleanSlug = encodeURIComponent(normalizeUrlSlugSegment(app?.slug || app?.id));
  if (categorySlug) {
    breadcrumbElements.push({
      "@type": "ListItem",
      "position": 2,
      "name": specificCategory,
      "item": `${baseOrigin}/category/${encodeURIComponent(categorySlug)}`
    });
    breadcrumbElements.push({
      "@type": "ListItem",
      "position": 3,
      "name": app.name,
      "item": `${baseOrigin}/app/${cleanSlug}`
    });
  } else {
    breadcrumbElements.push({
      "@type": "ListItem",
      "position": 2,
      "name": app.name,
      "item": `${baseOrigin}/app/${cleanSlug}`
    });
  }

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": breadcrumbElements
  };
}

export function buildFaqSchema(app: any) {
  const rawFaqs = Array.isArray(app?.faqs) ? app.faqs : [];
  const validFaqs = rawFaqs.filter((f: any) => f && f.question && f.answer && stripHtml(f.question).length > 0 && stripHtml(f.answer).length > 0);
  if (validFaqs.length === 0) return null;

  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": validFaqs.map((faq: any) => ({
      "@type": "Question",
      "name": cleanFaqQuestion(stripHtml(faq.question)) || stripHtml(faq.question),
      "acceptedAnswer": {
        "@type": "Answer",
        "text": stripHtml(faq.answer)
      }
    }))
  };
}

