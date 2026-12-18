import { app } from './_app.mjs';

export default function handler(req, res) {
  try {
    const rawUrl = req.url || '/';
    const qIdx = rawUrl.indexOf('?');
    const params = new URLSearchParams(qIdx >= 0 ? rawUrl.slice(qIdx + 1) : '');
    const targetPath = typeof req.query?.__path === 'string' ? req.query.__path : params.get('__path');

    if (targetPath && targetPath.startsWith('/')) {
      params.delete('__path');
      const qs = params.toString();
      req.url = qs ? `${targetPath}?${qs}` : targetPath;
    } else if (
      !rawUrl.startsWith('/api') &&
      !rawUrl.startsWith('/robots.txt') &&
      !rawUrl.startsWith('/sitemap.xml')
    ) {
      req.url = '/api' + (rawUrl.startsWith('/') ? rawUrl : '/' + rawUrl);
    }

    return app(req, res);
  } catch (err) {
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          error: 'خطأ داخلي في الخادم',
          details: err?.message || String(err)
        })
      );
    }
  }
}
