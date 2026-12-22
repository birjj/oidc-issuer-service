// A tiny static server that behaves like Netlify for what the Issuer relies
// on: it applies `_headers` and the redirects in `netlify.toml`, and like
// Netlify it serves 404.html for unknown addresses and falls back to
// application/octet-stream for files without a known extension. That way
// the tests exercise the real deploy config.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize } from 'node:path';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function parseHeaders(file: string): Map<string, [string, string][]> {
  const rules = new Map<string, [string, string][]>();
  if (!existsSync(file)) return rules;
  let current: [string, string][] | undefined;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (/^\s/.test(line)) {
      const i = line.indexOf(':');
      current?.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]);
    } else {
      current = [];
      rules.set(line.trim(), current);
    }
  }
  return rules;
}

interface Redirect {
  to: string;
  status: number;
}

/** Status 200 rewrites the path; anything else sends the browser on. */
function parseRedirects(file: string): Map<string, Redirect> {
  const redirects = new Map<string, Redirect>();
  const toml = readFileSync(file, 'utf8');
  for (const block of toml.split('[[redirects]]').slice(1)) {
    const from = /from\s*=\s*"([^"]+)"/.exec(block)?.[1];
    const to = /to\s*=\s*"([^"]+)"/.exec(block)?.[1];
    const status = /status\s*=\s*(\d+)/.exec(block)?.[1];
    if (from && to) redirects.set(from, { to, status: Number(status ?? 301) });
  }
  return redirects;
}

export async function startNetlifyLikeServer(opts: {
  root: () => string;
  netlifyToml: string;
  /** Defaults to any free port on 127.0.0.1. */
  port?: number;
  host?: string;
}): Promise<{ origin: string; close: () => Promise<void> }> {
  const redirects = parseRedirects(opts.netlifyToml);

  const server: Server = createServer((req, res) => {
    const root = opts.root();
    const headerRules = parseHeaders(join(root, '_headers'));
    const url = new URL(req.url ?? '/', 'http://localhost');
    const redirect = redirects.get(url.pathname);
    if (redirect && redirect.status !== 200) {
      res.writeHead(redirect.status, { Location: redirect.to + url.search }).end();
      return;
    }
    const path = redirect?.to ?? url.pathname;
    let file = normalize(join(root, decodeURIComponent(path)));
    if (!file.startsWith(root)) {
      res.writeHead(400).end();
      return;
    }
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!existsSync(file)) {
      const notFound = join(root, '404.html');
      res.writeHead(404, { 'Content-Type': MIME['.html'] }).end(existsSync(notFound) ? readFileSync(notFound) : 'Not found');
      return;
    }
    res.setHeader('Content-Type', MIME[extname(file)] ?? 'application/octet-stream');
    for (const [pattern, headers] of headerRules) {
      const matches = pattern.endsWith('/*') ? url.pathname.startsWith(pattern.slice(0, -1)) : pattern === url.pathname;
      if (matches) for (const [name, value] of headers) res.setHeader(name, value);
    }
    res.end(readFileSync(file));
  });

  const host = opts.host ?? '127.0.0.1';
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(opts.port ?? 0, host, resolve);
  });
  const { port } = server.address() as AddressInfo;
  return {
    origin: `http://${host}:${port}`,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}
