import type { IncomingMessage, ServerResponse } from 'http';
import { app } from '../apiApp';

export default function handler(
  req: IncomingMessage & { query?: Record<string, string | string[]> },
  res: ServerResponse
) {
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

  return (app as any)(req, res);
}
