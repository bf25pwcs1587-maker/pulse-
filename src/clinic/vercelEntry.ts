import type { IncomingMessage, ServerResponse } from 'http';
import { createClinicApp } from './createClinicApp.ts';

const { app } = createClinicApp();

/**
 * Restores the original `/api/...` path when Vercel rewrites `/api/(.*)`
 * to `/api/index?__vc_path=$1` so Express routes match consistently.
 */
export function normalizeVercelApiUrl(
  rawUrl: string | undefined,
  matchedPathHeader?: string | string[]
): string {
  const urlStr = rawUrl || '/';

  if (urlStr.startsWith('/api/index')) {
    const parsed = new URL(urlStr, 'http://localhost');
    const rewrittenPath = parsed.searchParams.get('__vc_path');
    if (rewrittenPath !== null) {
      parsed.searchParams.delete('__vc_path');
      const cleanSegment = rewrittenPath.replace(/^\/+/, '');
      if (cleanSegment.includes('..')) {
        return '/api/__invalid__';
      }
      const remainingQuery = parsed.searchParams.toString();
      return `/api/${cleanSegment}${remainingQuery ? `?${remainingQuery}` : ''}`;
    }

    const headerVal = Array.isArray(matchedPathHeader) ? matchedPathHeader[0] : matchedPathHeader;
    if (headerVal && headerVal.startsWith('/api/') && !headerVal.startsWith('/api/index')) {
      const remainingQuery = parsed.searchParams.toString();
      return `${headerVal}${remainingQuery ? `?${remainingQuery}` : ''}`;
    }
  }

  return urlStr;
}

export default function handler(req: IncomingMessage, res: ServerResponse) {
  req.url = normalizeVercelApiUrl(req.url, req.headers['x-matched-path']);
  return app(req, res);
}
