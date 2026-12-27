import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    fs: {
      // Do not serve private files from the dev server.
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem}',
        '**/.data/**',
        '**/server/**',
        '**/scripts/**',
        '**/README.md',
        '**/package.json',
        '**/package-lock.json',
      ],
    },
    proxy: {
      '/api': 'http://127.0.0.1:5000',
      '/health': 'http://127.0.0.1:5000',
    },
  },
  preview: {
    port: 4173,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 1400,
  },
});
