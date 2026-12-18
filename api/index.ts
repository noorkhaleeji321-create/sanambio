import type { IncomingMessage, ServerResponse } from 'http';
import { app } from '../apiApp';

export default function handler(
  req: IncomingMessage & { query?: Record<string, string | string[]> },
  res: ServerResponse
) {
  const rawUrl = req.url || '/';
  const targetPath = req.query?.__path;
  if (typeof targetPath === 'string' && targetPath.startsWith('/')) {
    req.url = targetPath;
  } else if (!rawUrl.startsWith('/api') && !rawUrl.startsWith('/robots.txt') && !rawUrl.startsWith('/sitemap.xml')) {
    req.url = '/api' + (rawUrl.startsWith('/') ? rawUrl : '/' + rawUrl);
  }
  return (app as any)(req, res);
}
