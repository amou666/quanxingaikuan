import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

function trailingSlashRedirect() {
  return {
    name: 'trailing-slash-redirect',
    configureServer(server: any) {
      server.middlewares.use((req: any, res: any, next: any) => {
        const [pathname, search = ''] = (req.url || '').split('?');
        if (pathname === '/fashion' || pathname === '/jewelry') {
          res.statusCode = 302;
          res.setHeader('Location', `${pathname}/${search ? `?${search}` : ''}`);
          res.end();
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [trailingSlashRedirect(), react()],
  base: process.env.VITE_PUBLIC_BASE || '/fashion/',
  resolve: {
    alias: {
      '@fashionai/shared/src/constants': path.resolve(__dirname, '../../packages/shared/src/constants.ts'),
      '@fashionai/shared': path.resolve(__dirname, '../../packages/shared/src/index.ts'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
      '/uploads': {
        target: 'http://localhost:4000',
      },
      '/jewelry': {
        target: 'http://localhost:5175',
        changeOrigin: true,
        rewrite: (requestPath) => (requestPath === '/jewelry' ? '/jewelry/' : requestPath),
      },
    },
  },
});
