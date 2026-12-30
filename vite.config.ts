import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    outDir: 'dist',
    rollupOptions: {
      output: {
        manualChunks(rawId) {
          const id = rawId.replace(/\\/g, '/');
          if (!id.includes('/node_modules/')) return;
          if (
            id.includes('/node_modules/react/') ||
            id.includes('/node_modules/react-dom/') ||
            id.includes('/node_modules/scheduler/') ||
            id.includes('/node_modules/react-router/') ||
            id.includes('/node_modules/react-router-dom/')
          ) {
            return 'react-vendor';
          }
          if (
            id.includes('/node_modules/@codemirror/') ||
            id.includes('/node_modules/@lezer/') ||
            id.includes('/node_modules/style-mod/') ||
            id.includes('/node_modules/w3c-keyname/') ||
            id.includes('/node_modules/crelt/')
          ) {
            return 'codemirror';
          }
          if (id.includes('/node_modules/lucide-react/')) {
            return 'lucide-icons';
          }
        },
      },
    },
  },
});
