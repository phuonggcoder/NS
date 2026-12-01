import fs from 'node:fs';
import path from 'node:path';
import { applySecurityHeaders } from './server-auth.mjs';
import { getPublicSiteSpec, getPublishedSite, sanitizeSlug, storeGet } from './server-store.mjs';

function escapeHtmlAttr(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function injectDynamicMetaIntoHtml(rawHtml, meta = {}) {
  if (typeof rawHtml !== 'string' || !rawHtml.includes('</head>')) {
    return rawHtml;
  }

  const title = escapeHtmlAttr(meta.title || 'SpecPage Studio');
  const description = escapeHtmlAttr(meta.description || '');
  const ogTitle = escapeHtmlAttr(meta.ogTitle || meta.title || 'SpecPage Studio');
  const ogDescription = escapeHtmlAttr(meta.ogDescription || meta.description || '');
  const ogImage =
    meta.ogImage && /^https?:\/\//i.test(String(meta.ogImage))
      ? escapeHtmlAttr(meta.ogImage)
      : '';
  const canonicalUrl =
    meta.canonicalUrl && /^https?:\/\//i.test(String(meta.canonicalUrl))
      ? escapeHtmlAttr(meta.canonicalUrl)
      : '';

  let html = rawHtml.replace(/<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`);
  if (description) {
    if (/<meta\s+name=["']description["'][^>]*>/i.test(html)) {
      html = html.replace(
        /<meta\s+name=["']description["'][^>]*>/i,
        `<meta name="description" content="${description}" />`
      );
    }
  }

  const extraTags = [
    meta.robotsNoIndex ? '<meta name="robots" content="noindex, nofollow" />' : '',
    canonicalUrl ? `<link rel="canonical" href="${canonicalUrl}" />` : '',
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${ogTitle}" />`,
    ogDescription ? `<meta property="og:description" content="${ogDescription}" />` : '',
    ogImage ? `<meta property="og:image" content="${ogImage}" />` : '',
    `<meta name="twitter:card" content="${ogImage ? 'summary_large_image' : 'summary'}" />`,
    `<meta name="twitter:title" content="${ogTitle}" />`,
    ogDescription ? `<meta name="twitter:description" content="${ogDescription}" />` : '',
    ogImage ? `<meta name="twitter:image" content="${ogImage}" />` : '',
  ]
    .filter(Boolean)
    .join('\n    ');

  return html.replace('</head>', `    ${extraTags}\n  </head>`);
}

async function resolveMenuMetaForSlug(slug, rootDir) {
  const safeSlug = sanitizeSlug(slug || '') || null;
  const projectsData = await storeGet('projects', null, rootDir);
  let matched = null;
  if (projectsData && Array.isArray(projectsData.projects)) {
    matched = safeSlug
      ? projectsData.projects.find((p) => p && p.slug === safeSlug)
      : projectsData.projects.find((p) => p && p.id === projectsData.activeProjectId) ||
        projectsData.projects[0];
  }

  let spec = matched?.spec;
  if (!spec?.digitalMenu) {
    const published = await getPublishedSite(safeSlug, rootDir);
    if (published?.spec?.digitalMenu) {
      spec = published.spec;
    }
  }

  if (!spec?.digitalMenu?.enabled) return null;
  const dm = spec.digitalMenu;
  return {
    title: dm.seo?.title || `${dm.brandName} — Thực đơn điện tử`,
    description: dm.seo?.description || dm.description || spec.meta?.description || '',
    ogTitle: dm.seo?.title || `${dm.brandName} — Thực đơn điện tử`,
    ogDescription: dm.seo?.description || dm.description || spec.meta?.ogDescription || '',
    ogImage: dm.seo?.ogImage || dm.theme?.bannerUrl || spec.meta?.ogImage || '',
    canonicalUrl: spec.meta?.canonicalUrl || '',
    robotsNoIndex: Boolean(spec.meta?.robotsNoIndex),
  };
}

export async function handleDynamicSpaHtmlRequest(req, res, { rootDir = process.cwd(), distDir } = {}) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return false;
  }

  const urlObj = new URL(req.url || '/', 'http://localhost');
  const pathname = decodeURIComponent(urlObj.pathname);
  const mode = urlObj.searchParams.get('mode');
  const menuMatch = pathname.match(/^\/menu\/([a-z0-9-]+)\/?$/i);
  const slugParam = menuMatch?.[1] || urlObj.searchParams.get('slug') || '';

  const isMenuRoute = Boolean(menuMatch) || (pathname === '/' && mode === 'menu');
  const isLiveRoute = pathname === '/' && mode === 'live' && Boolean(slugParam);

  if (!isMenuRoute && !isLiveRoute) {
    return false;
  }

  const resolvedDist = distDir || path.resolve(rootDir, 'dist');
  const distIndex = path.join(resolvedDist, 'index.html');
  const fallbackIndex = path.join(rootDir, 'index.html');
  const htmlPath = fs.existsSync(distIndex)
    ? distIndex
    : fs.existsSync(fallbackIndex)
      ? fallbackIndex
      : null;

  if (!htmlPath) {
    return false;
  }

  let metaPayload = null;
  if (isMenuRoute) {
    metaPayload = await resolveMenuMetaForSlug(slugParam || 'du-an-mau', rootDir);
  } else if (isLiveRoute) {
    const publicSite = await getPublicSiteSpec(slugParam, rootDir, { mode: 'live' });
    if (publicSite?.spec?.meta) {
      const m = publicSite.spec.meta;
      metaPayload = {
        title: m.title,
        description: m.description,
        ogTitle: m.ogTitle || m.title,
        ogDescription: m.ogDescription || m.description,
        ogImage: m.ogImage,
        canonicalUrl: m.canonicalUrl,
        robotsNoIndex: Boolean(m.robotsNoIndex),
      };
    }
  }

  if (!metaPayload) {
    return false;
  }

  const rawHtml = await fs.promises.readFile(htmlPath, 'utf8');
  const finalHtml = injectDynamicMetaIntoHtml(rawHtml, metaPayload);

  applySecurityHeaders(res, req);
  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.end(req.method === 'HEAD' ? '' : finalHtml);
  return true;
}
