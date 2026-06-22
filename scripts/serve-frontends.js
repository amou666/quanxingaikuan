const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const apiTarget = {
  host: process.env.API_HOST || '127.0.0.1',
  port: Number(process.env.API_PORT || process.env.SERVER_PORT || 4000),
};
const listenHost = process.env.HOST || '127.0.0.1';
const clientPort = Number(process.env.CLIENT_PORT || 5173);
const adminPort = Number(process.env.ADMIN_PORT || 5174);

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

function proxy(req, res, stripApiPrefix) {
  const targetPath = stripApiPrefix ? req.url.replace(/^\/api(?=\/|$)/, '') || '/' : req.url;
  const request = http.request(
    {
      host: apiTarget.host,
      port: apiTarget.port,
      method: req.method,
      path: targetPath,
      headers: {
        ...req.headers,
        host: `${apiTarget.host}:${apiTarget.port}`,
      },
    },
    (upstream) => {
      res.writeHead(upstream.statusCode || 502, upstream.headers);
      upstream.pipe(res);
    },
  );

  request.on('error', (error) => {
    res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(`Proxy error: ${error.message}`);
  });

  req.pipe(request);
}

function serveFile(res, filePath) {
  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'content-type': mimeTypes[ext] || 'application/octet-stream',
      'cache-control': ext === '.html' ? 'no-store' : 'public, max-age=31536000, immutable',
    });
    res.end(data);
  });
}

function createServer(distDir, port, name) {
  const jewelryDistDir = path.join(root, 'packages', 'jewelry-client', 'dist');
  const server = http.createServer((req, res) => {
    if (!req.url) {
      res.writeHead(400);
      res.end();
      return;
    }

    if (req.url.startsWith('/api/')) {
      proxy(req, res, true);
      return;
    }
    if (req.url.startsWith('/uploads/')) {
      proxy(req, res, false);
      return;
    }

    const urlPath = decodeURIComponent(req.url.split('?')[0]);
    if (name === 'Client' && urlPath === '/') {
      res.writeHead(302, { location: '/fashion/' });
      res.end();
      return;
    }
    if (name === 'Client' && urlPath === '/jewelry') {
      res.writeHead(302, { location: `/jewelry/${req.url.includes('?') ? `?${req.url.split('?')[1]}` : ''}` });
      res.end();
      return;
    }
    if (name === 'Client' && urlPath === '/fashion') {
      res.writeHead(302, { location: `/fashion/${req.url.includes('?') ? `?${req.url.split('?')[1]}` : ''}` });
      res.end();
      return;
    }
    if (
      name === 'Client' &&
      !urlPath.startsWith('/fashion') &&
      !urlPath.startsWith('/jewelry') &&
      !urlPath.startsWith('/api/') &&
      !urlPath.startsWith('/uploads/')
    ) {
      res.writeHead(302, { location: `/fashion${req.url}` });
      res.end();
      return;
    }
    if (name === 'Client' && (urlPath === '/jewelry' || urlPath.startsWith('/jewelry/'))) {
      const jewelryPath = urlPath.replace(/^\/jewelry\/?/, '/');
      const safeJewelryPath = path.normalize(jewelryPath).replace(/^(\.\.[/\\])+/, '');
      let jewelryFilePath = path.join(jewelryDistDir, safeJewelryPath);
      if (jewelryPath === '/' || !path.extname(jewelryFilePath)) {
        jewelryFilePath = path.join(jewelryDistDir, 'index.html');
      }
      if (!jewelryFilePath.startsWith(jewelryDistDir)) {
        res.writeHead(403);
        res.end();
        return;
      }
      fs.stat(jewelryFilePath, (error, stat) => {
        if (error || !stat.isFile()) {
          serveFile(res, path.join(jewelryDistDir, 'index.html'));
          return;
        }
        serveFile(res, jewelryFilePath);
      });
      return;
    }

    const appPath = name === 'Client' && (urlPath === '/fashion' || urlPath.startsWith('/fashion/'))
      ? urlPath.replace(/^\/fashion\/?/, '/')
      : urlPath;
    const safePath = path.normalize(appPath).replace(/^(\.\.[/\\])+/, '');
    let filePath = path.join(distDir, safePath);

    if (appPath === '/' || !path.extname(filePath)) {
      filePath = path.join(distDir, 'index.html');
    }

    if (!filePath.startsWith(distDir)) {
      res.writeHead(403);
      res.end();
      return;
    }

    fs.stat(filePath, (error, stat) => {
      if (error || !stat.isFile()) {
        serveFile(res, path.join(distDir, 'index.html'));
        return;
      }
      serveFile(res, filePath);
    });
  });

  server.listen(port, listenHost, () => {
    console.log(`${name} listening on http://${listenHost}:${port}`);
    console.log(`${name} proxy /api and /uploads to http://${apiTarget.host}:${apiTarget.port}`);
  });
}

createServer(path.join(root, 'packages', 'client', 'dist'), clientPort, 'Client');
createServer(path.join(root, 'packages', 'admin', 'dist'), adminPort, 'Admin');
