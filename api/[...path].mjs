import { app } from './_app.mjs';

export default function handler(req, res) {
  let url = req.url || '/';

  if (!url.startsWith('/api/')) {
    const rawPath = req.query?.path;
    const segments = Array.isArray(rawPath)
      ? rawPath.join('/')
      : typeof rawPath === 'string'
        ? rawPath
        : '';
    const qIdx = url.indexOf('?');
    const qs = qIdx >= 0 ? url.slice(qIdx) : '';
    if (segments) {
      url = `/api/${segments.replace(/^\/+/, '')}${qs}`;
    } else if (!url.startsWith('/api')) {
      url = `/api${url.startsWith('/') ? url : `/${url}`}`;
    }
    req.url = url;
  }

  return app(req, res);
}
