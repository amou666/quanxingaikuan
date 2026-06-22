import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

function trailingSlashRedirect() {
  return {
    name: 'trailing-slash-redirect',
    configureServer(server: any) {
      server.middlewares.use((req: any, res: any, next: any) => {
        const [pathname, search = ''] = (req.url || '').split('?');
        if (pathname === '/jewelry') {
          res.statusCode = 302;
          res.setHeader('Location', `/jewelry/${search ? `?${search}` : ''}`);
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
  base: '/jewelry/',
  resolve: {
    alias: {
      '@fashionai/shared/src/constants': path.resolve(__dirname, '../../packages/shared/src/constants.ts'),
      '@fashionai/shared': path.resolve(__dirname, '../../packages/shared/src/index.ts'),
    },
  },
  server: {
    port: 5175,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
        rewrite: (value) => value.replace(/^\/api/, ''),
      },
      '/uploads': {
        target: 'http://localhost:4000',
      },
    },
  },
});
