import { app } from './_app.mjs';

export default function handler(req, res) {
  const rawUrl = req.url || '/';
  const targetPath = req.query?.__path;
  if (typeof targetPath === 'string' && targetPath.startsWith('/')) {
    req.url = targetPath;
  } else if (!rawUrl.startsWith('/api') && !rawUrl.startsWith('/robots.txt') && !rawUrl.startsWith('/sitemap.xml')) {
    req.url = '/api' + (rawUrl.startsWith('/') ? rawUrl : '/' + rawUrl);
  }
  return app(req, res);
}
