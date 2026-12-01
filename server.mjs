import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  handleApiRequest,
  handlePublishedAssetRequest,
  handleSeoDiscoveryRequest,
} from './server-api.mjs';
import { applySecurityHeaders } from './server-auth.mjs';
import { handleDynamicSpaHtmlRequest } from './server-seo-html.mjs';
import { getPublicDir, getStorageMode, resolveSafeChild } from './server-store.mjs';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.zip': 'application/zip',
  '.exe': 'application/vnd.microsoft.portable-executable',
};

async function tryResolveStaticFile(baseDir, urlPath) {
  const relative = urlPath.replace(/^\/+/, '');
  try {
    const candidate = resolveSafeChild(baseDir, relative);
    const stat = await fs.promises.stat(candidate);
    if (stat.isFile()) return candidate;
    if (stat.isDirectory()) {
      const idx = path.join(candidate, 'index.html');
      const idxStat = await fs.promises.stat(idx);
      if (idxStat.isFile()) return idx;
    }
  } catch {
    // Not found in this baseDir
  }
  return null;
}

async function sendFile(res, req, filePath, isAsset) {
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const cacheHeader = isAsset
    ? 'public, max-age=31536000, immutable'
    : 'no-cache';

  applySecurityHeaders(res, req);
  res.statusCode = 200;
  res.setHeader('Content-Type', mime);
  res.setHeader('Cache-Control', cacheHeader);

  if (ext === '.zip' || ext === '.exe') {
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${path.basename(filePath)}"`
    );
  }

  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  const stream = fs.createReadStream(filePath);
  stream.on('error', () => {
    if (!res.headersSent) {
      res.statusCode = 500;
      res.end('Internal Server Error');
    }
  });
  stream.pipe(res);
}

export function createSpecPageServer(options = {}) {
  const rootDir = options.rootDir || process.cwd();
  const publicDir = options.publicDir || getPublicDir(rootDir);
  const distDir = options.distDir || path.resolve(rootDir, 'dist');
  const assetRootDir = options.assetRootDir || path.resolve(path.dirname(fileURLToPath(import.meta.url)));
  const resolvedPublicFallback = path.join(assetRootDir, 'public');
  const resolvedDistDir = fs.existsSync(distDir) ? distDir : path.join(assetRootDir, 'dist');

  return http.createServer(async (req, res) => {
    if (await handleApiRequest(req, res, { rootDir })) {
      return;
    }

    if (await handleSeoDiscoveryRequest(req, res, rootDir)) {
      return;
    }

    if (await handlePublishedAssetRequest(req, res, rootDir)) {
      return;
    }

    const urlObj = new URL(req.url || '/', 'http://localhost');
    const pathname = decodeURIComponent(urlObj.pathname);

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.statusCode = 405;
      res.end('Method Not Allowed');
      return;
    }

    if (pathname !== '/') {
      const publicMatch =
        (await tryResolveStaticFile(publicDir, pathname)) ||
        (publicDir !== resolvedPublicFallback
          ? await tryResolveStaticFile(resolvedPublicFallback, pathname)
          : null);
      if (publicMatch) {
        await sendFile(res, req, publicMatch, false);
        return;
      }
    }

    const distPath = pathname === '/' ? '/index.html' : pathname;
    const distMatch = await tryResolveStaticFile(resolvedDistDir, distPath);
    if (distMatch) {
      await sendFile(res, req, distMatch, pathname.startsWith('/assets/'));
      return;
    }

    if (await handleDynamicSpaHtmlRequest(req, res, { rootDir, distDir: resolvedDistDir })) {
      return;
    }

    if (!path.extname(pathname)) {
      const spaIndex = path.join(resolvedDistDir, 'index.html');
      if (fs.existsSync(spaIndex)) {
        await sendFile(res, req, spaIndex, false);
        return;
      }
    }

    applySecurityHeaders(res, req);
    res.statusCode = 404;
    res.end('Not Found');
  });
}

export async function startSpecPageServer(options = {}) {
  const port = options.port !== undefined ? Number(options.port) : Number(process.env.PORT || 3000);
  const host = options.host || process.env.HOST || '0.0.0.0';
  const server = createSpecPageServer(options);

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, resolve);
  });

  const addr = server.address();
  const actualPort = typeof addr === 'object' && addr ? addr.port : port;
  return { server, host, port: actualPort };
}

function normalizeEntryPath(p) {
  const resolved = path.resolve(p);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

const isEntrypoint =
  Boolean(process.argv[1]) &&
  normalizeEntryPath(process.argv[1]) === normalizeEntryPath(fileURLToPath(import.meta.url));

if (isEntrypoint) {
  startSpecPageServer().then(({ host, port }) => {
    console.log(
      `SpecPage Studio server running on http://${host}:${port} (storage: ${getStorageMode()})`
    );
  });
}
