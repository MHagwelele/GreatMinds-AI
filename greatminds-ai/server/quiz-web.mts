import { existsSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const serveStatic = createRequire(import.meta.url)('serve-static') as (
  root: string, options: { index: string; redirect: boolean; dotfiles: string }
) => (req: IncomingMessage, res: ServerResponse, next: (error?: unknown) => void) => void;

export function quizWeb(root: string) {
  if (!existsSync(resolve(root, 'index.html'))) return undefined;
  const serve = serveStatic(root, { index: 'index.html', redirect: false, dotfiles: 'deny' });
  return (req: IncomingMessage, res: ServerResponse) => {
    // Navigations use the Expo Router entry point. Assets are limited to the export directory.
    if (req.headers.accept?.includes('text/html')) req.url = '/index.html';
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    serve(req, res, () => { res.writeHead(404); res.end(); });
  };
}
