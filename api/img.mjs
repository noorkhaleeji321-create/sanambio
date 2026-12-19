const SUPA_STORAGE_PUBLIC_PREFIX = 'https://ecowrkizfpmcpsyzvvze.supabase.co/storage/v1/object/public/store_media/';
const SAFE_PATH_RE = /^(images|gallery|pain_areas|branding|media)\/[a-zA-Z0-9._-]+$/;

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.end('Method Not Allowed');
    return;
  }

  try {
    const rawUrl = req.url || '';
    const qIdx = rawUrl.indexOf('?');
    const params = new URLSearchParams(qIdx >= 0 ? rawUrl.slice(qIdx + 1) : '');
    const imgPath = (req.query?.path || params.get('path') || '').toString().trim();

    if (!imgPath || imgPath.includes('..') || !SAFE_PATH_RE.test(imgPath)) {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end('Invalid image path');
      return;
    }

    const upstreamUrl = `${SUPA_STORAGE_PUBLIC_PREFIX}${imgPath}`;
    const upstream = await fetch(upstreamUrl, {
      method: req.method === 'HEAD' ? 'HEAD' : 'GET'
    });

    if (!upstream.ok) {
      res.statusCode = upstream.status === 404 ? 404 : 502;
      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60');
      res.end('Image not found');
      return;
    }

    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) {
      res.statusCode = 415;
      res.end('Unsupported media type');
      return;
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', contentType);
    // Override Supabase's "private, no-cache" header so Vercel Edge CDN caches for 1 year
    res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable');
    res.setHeader('CDN-Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Vercel-CDN-Cache-Control', 'public, max-age=31536000, immutable');

    const etag = upstream.headers.get('etag');
    if (etag) res.setHeader('ETag', etag);

    if (req.method === 'HEAD') {
      const cl = upstream.headers.get('content-length');
      if (cl) res.setHeader('Content-Length', cl);
      res.end();
      return;
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    res.setHeader('Content-Length', String(buf.length));
    res.end(buf);
  } catch (err) {
    res.statusCode = 502;
    res.setHeader('Cache-Control', 'public, max-age=30');
    res.end('Upstream image error');
  }
}
